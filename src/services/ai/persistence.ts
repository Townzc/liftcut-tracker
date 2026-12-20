import type { SupabaseClient } from "@supabase/supabase-js";

import type { AiNutritionGenerationConstraints, AiTrainingGenerationConstraints } from "@liftcut/core/ai-schemas";
import type { AiProfileSnapshot } from "@/services/ai/types";

function nowIso(): string {
  return new Date().toISOString();
}

export async function fetchAiProfileSnapshot(
  supabase: SupabaseClient,
  userId: string,
): Promise<AiProfileSnapshot> {
  const { data, error } = await supabase
    .from("user_settings")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return {
    gender: String(data?.gender ?? "unknown") as AiProfileSnapshot["gender"],
    age: Number(data?.age ?? 0),
    height: Number(data?.height ?? 0),
    currentWeight: Number(data?.current_weight ?? 0),
    targetWeight: Number(data?.target_weight ?? 0),
    weeklyTrainingDays: Number(data?.weekly_training_days ?? 0),
    calorieTarget: Number(data?.calorie_target ?? 0),
    proteinTarget: Number(data?.protein_target ?? 0),
    targetWeeklyLossMin: Number(data?.target_weekly_loss_min ?? 0),
    targetWeeklyLossMax: Number(data?.target_weekly_loss_max ?? 0),
    fitnessGoal: String(data?.fitness_goal ?? "fat_loss") as AiProfileSnapshot["fitnessGoal"],
    trainingExperience: String(data?.training_experience ?? "beginner") as AiProfileSnapshot["trainingExperience"],
    trainingLocation: String(data?.training_location ?? "mixed") as AiProfileSnapshot["trainingLocation"],
    availableEquipment: Array.isArray(data?.available_equipment)
      ? data.available_equipment.map((item: unknown) => String(item).trim()).filter(Boolean)
      : [],
    sessionDurationMinutes: Number(data?.session_duration_minutes ?? 0),
    dietPreference: String(data?.diet_preference ?? "none") as AiProfileSnapshot["dietPreference"],
    foodRestrictions: String(data?.food_restrictions ?? ""),
    injuryNotes: String(data?.injury_notes ?? ""),
    lifestyleNotes: String(data?.lifestyle_notes ?? ""),
  };
}

export async function insertTrainingGenerationHistory(
  supabase: SupabaseClient,
  row: {
    userId: string;
    goalType: string;
    profile: AiProfileSnapshot;
    constraints: AiTrainingGenerationConstraints & { locale?: string };
    modelName: string;
    promptVersion: string;
    rawResponse: unknown;
    parsedPlan: unknown;
    status: "success" | "failed" | "draft";
    errorMessage?: string;
  },
): Promise<string | null> {
  const { data, error } = await supabase
    .from("ai_training_plan_generations")
    .insert({
      user_id: row.userId,
      goal_type: row.goalType,
      input_profile_json: row.profile,
      input_constraints_json: row.constraints,
      model_name: row.modelName,
      prompt_version: row.promptVersion,
      raw_response_json: row.rawResponse,
      parsed_plan_json: row.parsedPlan,
      status: row.status,
      error_message: row.errorMessage ?? null,
      updated_at: nowIso(),
    })
    .select("id")
    .single();

  if (error) {
    console.error("[ai] failed to insert training generation history", error);
    return null;
  }

  return String(data?.id ?? "");
}

export async function insertNutritionGenerationHistory(
  supabase: SupabaseClient,
  row: {
    userId: string;
    goalType: string;
    profile: AiProfileSnapshot;
    constraints: AiNutritionGenerationConstraints & { locale?: string };
    modelName: string;
    promptVersion: string;
    rawResponse: unknown;
    parsedPlan: unknown;
    status: "success" | "failed" | "draft";
    errorMessage?: string;
  },
): Promise<string | null> {
  const { data, error } = await supabase
    .from("ai_nutrition_plan_generations")
    .insert({
      user_id: row.userId,
      goal_type: row.goalType,
      input_profile_json: row.profile,
      input_constraints_json: row.constraints,
      model_name: row.modelName,
      prompt_version: row.promptVersion,
      raw_response_json: row.rawResponse,
      parsed_plan_json: row.parsedPlan,
      status: row.status,
      error_message: row.errorMessage ?? null,
      updated_at: nowIso(),
    })
    .select("id")
    .single();

  if (error) {
    console.error("[ai] failed to insert nutrition generation history", error);
    return null;
  }

  return String(data?.id ?? "");
}
