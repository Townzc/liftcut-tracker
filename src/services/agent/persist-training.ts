import "server-only";
import type { PoolClient } from "pg";
import type { Plan } from "@liftcut/core/agent-contracts";
import type { TrainingDraft } from "@/lib/manual-training";

export function prescriptionDraft(plan: Plan): TrainingDraft {
  return {
    name: plan.plan_name,
    notes: [plan.summary, plan.reasoning_summary, `Goal: ${plan.goal_type}`,
      ...plan.warnings.map(w => `Note: ${w}`)].filter(Boolean).join("\n\n"),
    weeks: plan.weeks.map(week => ({
      weekNumber: week.week_number,
      days: week.days.map(day => ({
        dayNumber: day.day_number, title: day.title,
        notes: [week.focus, day.notes, `Estimated duration: ${day.estimated_duration_minutes} min`].filter(Boolean).join("\n"),
        exercises: day.exercises.map(ex => ({
          name: ex.name, sets: ex.sets, repRange: ex.rep_range, targetRpe: ex.target_rpe,
          notes: [ex.notes, `Rest: ${ex.rest_seconds}s`].filter(Boolean).join("\n"),
          alternativeExercises: ex.alternative_exercises,
        })),
      })),
    })),
  };
}

// Called inside the owner's locked approval transaction. Prior versions and
// their workout references survive both a successful edit and a rollback.
export async function persistTrainingPlan(db: PoolClient, userId: string, planId: string, plan: TrainingDraft) {
  await db.query("update public.training_plans set is_active=false,updated_at=now() where user_id=$1 and is_active", [userId]);
  await db.query(`insert into public.training_plans(id,user_id,name,notes,is_active) values($1,$2,$3,$4,true)`,
    [planId, userId, plan.name, plan.notes]);
  const weeks: { id: string; training_plan_id: string; week_number: number }[] = [];
  const days: { id: string; week_id: string; day_number: number; title: string; notes: string }[] = [];
  const exercises: { id: string; day_id: string; name: string; sets: number; rep_range: string; target_rpe: number; notes: string; alternative_exercises: string[] }[] = [];
  for (const week of plan.weeks) {
    const weekId = `${planId}-w${week.weekNumber}`;
    weeks.push({ id: weekId, training_plan_id: planId, week_number: week.weekNumber });
    for (const day of week.days) {
      const dayId = `${weekId}-d${day.dayNumber}`;
      days.push({ id: dayId, week_id: weekId, day_number: day.dayNumber, title: day.title,
        notes: day.notes });
      for (const [i, ex] of day.exercises.entries()) exercises.push({ id: `${dayId}-e${i+1}`, day_id: dayId, name: ex.name,
        sets: ex.sets, rep_range: ex.repRange, target_rpe: ex.targetRpe,
        notes: ex.notes, alternative_exercises: ex.alternativeExercises });
    }
  }
  // Three bounded batch inserts, not one network round trip per exercise.
  await db.query(`insert into public.training_plan_weeks(id,training_plan_id,week_number) select * from jsonb_to_recordset($1::jsonb)
    as x(id text,training_plan_id text,week_number integer)`, [JSON.stringify(weeks)]);
  await db.query(`insert into public.training_plan_days(id,week_id,day_number,title,notes) select * from jsonb_to_recordset($1::jsonb)
    as x(id text,week_id text,day_number integer,title text,notes text)`, [JSON.stringify(days)]);
  await db.query(`insert into public.training_plan_exercises(id,day_id,name,sets,rep_range,target_rpe,notes,alternative_exercises) select * from jsonb_to_recordset($1::jsonb)
    as x(id text,day_id text,name text,sets integer,rep_range text,target_rpe numeric,notes text,alternative_exercises text[])`, [JSON.stringify(exercises)]);
}
