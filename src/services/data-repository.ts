import { createDefaultSettings, createEmptyTrainingPlan, defaultQuickFoods } from "@/lib/demo-data";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { z } from "zod";
import { workoutLogSchema } from "@liftcut/core/schemas";
import { guestFactSchema, type PersonalRecord } from "@liftcut/core/personal-records";
import { normalizeExerciseActuals } from "@liftcut/core/workout-values";
import type { GuestAiHistoryItem } from "@/lib/guest-mode";
import type {
  AppDataSnapshot,
  AppLocale,
  BodyMetricLog,
  ExerciseLog,
  FoodLog,
  TrainingPlan,
  TrainingPlanSummary,
  UserProfile,
  UserSettings,
  WorkoutLog,
} from "@liftcut/core/types";

const AVATAR_BUCKET = "avatars";
const MAX_NICKNAME_LENGTH = 30;

export interface UserDataBundle {
  snapshot: AppDataSnapshot;
  planList: TrainingPlanSummary[];
}

export interface DeleteTrainingPlanResult {
  deletedPlanId: string;
  nextActivePlanId: string | null;
}

function nowIso(): string {
  return new Date().toISOString();
}

function generateId(prefix: string): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `${prefix}-${crypto.randomUUID()}`;
  }

  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
}

function getFallbackDisplayName(email: string): string {
  const prefix = email.split("@")[0]?.trim();
  return prefix || "User";
}

function normalizeDisplayName(value: string | null | undefined, fallbackEmail: string): string {
  const trimmed = String(value ?? "").trim();
  if (trimmed) {
    return trimmed.slice(0, MAX_NICKNAME_LENGTH);
  }

  return getFallbackDisplayName(fallbackEmail);
}

function extractAvatarObjectPath(avatarUrl: string | null | undefined): string | null {
  const raw = String(avatarUrl ?? "").trim();
  if (!raw) {
    return null;
  }

  const marker = `/storage/v1/object/public/${AVATAR_BUCKET}/`;
  const markerIndex = raw.indexOf(marker);
  if (markerIndex === -1) {
    return null;
  }

  const pathWithQuery = raw.slice(markerIndex + marker.length);
  const pathOnly = pathWithQuery.split("?")[0] ?? "";
  const decoded = decodeURIComponent(pathOnly);
  return decoded || null;
}

function getFileExtension(file: File): string {
  const fromName = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (fromName) {
    return fromName;
  }

  if (file.type === "image/png") {
    return "png";
  }

  if (file.type === "image/webp") {
    return "webp";
  }

  return "jpg";
}

function normalizeSettings(row: Record<string, unknown> | null, userId: string): UserSettings {
  if (!row) {
    return createDefaultSettings(userId);
  }

  const rawGender = String(row.gender ?? "unknown");
  const gender: UserSettings["gender"] =
    rawGender === "male" || rawGender === "female" || rawGender === "other" || rawGender === "unknown"
      ? rawGender
      : "unknown";
  const rawFitnessGoal = String(row.fitness_goal ?? "fat_loss");
  const fitnessGoal: UserSettings["fitnessGoal"] =
    rawFitnessGoal === "fat_loss" ||
    rawFitnessGoal === "muscle_gain" ||
    rawFitnessGoal === "maintenance" ||
    rawFitnessGoal === "recomposition"
      ? rawFitnessGoal
      : "fat_loss";
  const rawTrainingExperience = String(row.training_experience ?? "beginner");
  const trainingExperience: UserSettings["trainingExperience"] =
    rawTrainingExperience === "beginner" ||
    rawTrainingExperience === "intermediate" ||
    rawTrainingExperience === "advanced"
      ? rawTrainingExperience
      : "beginner";
  const rawTrainingLocation = String(row.training_location ?? "mixed");
  const trainingLocation: UserSettings["trainingLocation"] =
    rawTrainingLocation === "gym" || rawTrainingLocation === "home" || rawTrainingLocation === "mixed"
      ? rawTrainingLocation
      : "mixed";
  const rawDietPreference = String(row.diet_preference ?? "none");
  const dietPreference: UserSettings["dietPreference"] =
    rawDietPreference === "none" ||
    rawDietPreference === "high_protein" ||
    rawDietPreference === "vegetarian" ||
    rawDietPreference === "low_carb" ||
    rawDietPreference === "balanced"
      ? rawDietPreference
      : "none";

  return {
    userId,
    gender,
    age: Number(row.age ?? 0),
    fitnessGoal,
    trainingExperience,
    trainingLocation,
    availableEquipment: Array.isArray(row.available_equipment)
      ? row.available_equipment.map((item) => String(item).trim()).filter(Boolean)
      : [],
    sessionDurationMinutes: Number(row.session_duration_minutes ?? 0),
    dietPreference,
    foodRestrictions: String(row.food_restrictions ?? ""),
    injuryNotes: String(row.injury_notes ?? ""),
    lifestyleNotes: String(row.lifestyle_notes ?? ""),
    height: Number(row.height ?? 0),
    currentWeight: Number(row.current_weight ?? 0),
    targetWeight: Number(row.target_weight ?? 0),
    weeklyTrainingDays: Number(row.weekly_training_days ?? 0),
    calorieTarget: Number(row.calorie_target ?? 0),
    proteinTarget: Number(row.protein_target ?? 0),
    targetWeeklyLossMin: Number(row.target_weekly_loss_min ?? 0),
    targetWeeklyLossMax: Number(row.target_weekly_loss_max ?? 0),
    updatedAt: String(row.updated_at ?? nowIso()),
  };
}

export function mapWorkoutLogs(
  logs: Record<string, unknown>[],
  exerciseRows: Record<string, unknown>[],
): WorkoutLog[] {
  const exerciseMap = new Map<string, ExerciseLog[]>();

  exerciseRows.forEach((row) => {
    const workoutLogId = String(row.workout_log_id);
    const list = exerciseMap.get(workoutLogId) ?? [];
    list.push(normalizeExerciseActuals({
      id: String(row.id),
      workoutLogId,
      exercisePlanId: String(row.exercise_plan_id ?? ""),
      name: String(row.name ?? ""),
      actualWeight: row.actual_weight,
      actualReps: row.actual_reps,
      actualRpe: row.actual_rpe,
      completed: Boolean(row.completed),
    }));
    exerciseMap.set(workoutLogId, list);
  });

  return logs.map((row) => ({
    id: String(row.id),
    userId: String(row.user_id),
    date: String(row.date),
    trainingPlanId: String(row.training_plan_id ?? ""),
    weekNumber: Number(row.week_number ?? 1),
    dayNumber: Number(row.day_number ?? 1),
    durationMinutes: Number(row.duration_minutes ?? 0),
    completed: Boolean(row.completed),
    notes: String(row.notes ?? ""),
    createdAt: String(row.created_at ?? nowIso()),
    exercises: exerciseMap.get(String(row.id)) ?? [],
  }));
}

function mapFoodLogs(rows: Record<string, unknown>[]): FoodLog[] {
  return rows.map((row) => ({
    id: String(row.id),
    userId: String(row.user_id),
    date: String(row.date),
    mealType: String(row.meal_type) as FoodLog["mealType"],
    foodName: String(row.food_name ?? ""),
    calories: Number(row.calories ?? 0),
    protein: Number(row.protein ?? 0),
    createdAt: String(row.created_at ?? nowIso()),
  }));
}

function mapBodyLogs(rows: Record<string, unknown>[]): BodyMetricLog[] {
  return rows.map((row) => ({
    id: String(row.id),
    userId: String(row.user_id),
    date: String(row.date),
    weight: Number(row.weight ?? 0),
    waist: Number(row.waist ?? 0),
    notes: row.notes ? String(row.notes) : "",
    createdAt: String(row.created_at ?? nowIso()),
  }));
}

function buildTrainingPlan(
  userId: string,
  planRow: Record<string, unknown> | null,
  weeksRows: Record<string, unknown>[],
  daysRows: Record<string, unknown>[],
  exerciseRows: Record<string, unknown>[],
): TrainingPlan {
  if (!planRow) {
    return createEmptyTrainingPlan(userId);
  }

  const dayMap = new Map<string, Record<string, unknown>[]>();
  exerciseRows.forEach((row) => {
    const dayId = String(row.day_id);
    const list = dayMap.get(dayId) ?? [];
    list.push(row);
    dayMap.set(dayId, list);
  });

  const weekDayMap = new Map<string, Record<string, unknown>[]>();
  daysRows.forEach((row) => {
    const weekId = String(row.week_id);
    const list = weekDayMap.get(weekId) ?? [];
    list.push(row);
    weekDayMap.set(weekId, list);
  });

  const weeks = [...weeksRows]
    .sort((a, b) => Number(a.week_number ?? 0) - Number(b.week_number ?? 0))
    .map((weekRow) => {
      const weekId = String(weekRow.id);
      const days = (weekDayMap.get(weekId) ?? [])
        .sort((a, b) => Number(a.day_number ?? 0) - Number(b.day_number ?? 0))
        .map((dayRow) => {
          const dayId = String(dayRow.id);
          const exercises = (dayMap.get(dayId) ?? []).map((exerciseRow) => ({
            id: String(exerciseRow.id),
            dayId,
            name: String(exerciseRow.name ?? ""),
            sets: Number(exerciseRow.sets ?? 0),
            repRange: String(exerciseRow.rep_range ?? ""),
            targetRpe: Number(exerciseRow.target_rpe ?? 0),
            notes: String(exerciseRow.notes ?? ""),
            alternativeExercises: Array.isArray(exerciseRow.alternative_exercises)
              ? (exerciseRow.alternative_exercises as string[])
              : [],
          }));

          return {
            id: dayId,
            weekId,
            dayNumber: Number(dayRow.day_number ?? 1),
            title: String(dayRow.title ?? `Day ${dayRow.day_number}`),
            notes: String(dayRow.notes ?? ""),
            exercises,
          };
        });

      return {
        id: weekId,
        trainingPlanId: String(planRow.id),
        weekNumber: Number(weekRow.week_number ?? 1),
        days,
      };
    });

  return {
    id: String(planRow.id),
    userId,
    name: String(planRow.name ?? "Unnamed plan"),
    notes: String(planRow.notes ?? ""),
    isActive: Boolean(planRow.is_active),
    createdAt: String(planRow.created_at ?? nowIso()),
    updatedAt: String(planRow.updated_at ?? nowIso()),
    weeks,
  };
}

export async function ensureUserProfile(
  userId: string,
  email: string,
  preferredLanguage: AppLocale = "zh-CN",
): Promise<UserProfile> {
  const supabase = getSupabaseBrowserClient();

  const { data: existing, error: existingError } = await supabase
    .from("profiles")
    .select("id, email, display_name, avatar_url, preferred_language, created_at, updated_at")
    .eq("id", userId)
    .maybeSingle();

  if (existingError) {
    throw existingError;
  }

  if (!existing) {
    const { error: insertError } = await supabase.from("profiles").insert({
      id: userId,
      email,
      display_name: normalizeDisplayName("", email),
      avatar_url: null,
      preferred_language: preferredLanguage,
      updated_at: nowIso(),
    });

    if (insertError) {
      throw insertError;
    }

    return {
      id: userId,
      email,
      displayName: normalizeDisplayName("", email),
      avatarUrl: undefined,
      preferredLanguage,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
  }

  if (String(existing.email ?? "") !== email) {
    const { error: updateEmailError } = await supabase
      .from("profiles")
      .update({ email, updated_at: nowIso() })
      .eq("id", userId);

    if (updateEmailError) {
      throw updateEmailError;
    }
  }

  return {
    id: String(existing.id),
    email: String(existing.email ?? email),
    displayName: normalizeDisplayName(existing.display_name as string | null | undefined, email),
    avatarUrl: existing.avatar_url ? String(existing.avatar_url) : undefined,
    preferredLanguage: String(existing.preferred_language ?? preferredLanguage) as AppLocale,
    createdAt: String(existing.created_at ?? nowIso()),
    updatedAt: String(existing.updated_at ?? nowIso()),
  };
}

export async function updateUserPreferredLanguage(userId: string, language: AppLocale): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  const { error } = await supabase
    .from("profiles")
    .update({ preferred_language: language, updated_at: nowIso() })
    .eq("id", userId);

  if (error) {
    throw error;
  }
}

export async function updateUserProfile(
  userId: string,
  patch: { displayName?: string | null; avatarUrl?: string | null },
): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  const payload: Record<string, unknown> = {
    updated_at: nowIso(),
  };

  if ("displayName" in patch) {
    payload.display_name = patch.displayName ? patch.displayName.trim().slice(0, MAX_NICKNAME_LENGTH) : null;
  }

  if ("avatarUrl" in patch) {
    payload.avatar_url = patch.avatarUrl || null;
  }

  const { error } = await supabase.from("profiles").update(payload).eq("id", userId);
  if (error) {
    throw error;
  }
}

export async function uploadUserAvatar(
  userId: string,
  file: File,
  previousAvatarUrl?: string | null,
): Promise<{ objectPath: string; avatarUrl: string }> {
  const supabase = getSupabaseBrowserClient();
  const extension = getFileExtension(file);
  const objectPath = `${userId}/avatar-${Date.now()}.${extension}`;

  const { error: uploadError } = await supabase.storage.from(AVATAR_BUCKET).upload(objectPath, file, {
    cacheControl: "3600",
    upsert: true,
    contentType: file.type,
  });

  if (uploadError) {
    throw uploadError;
  }

  const { data: publicData } = supabase.storage.from(AVATAR_BUCKET).getPublicUrl(objectPath);

  const previousPath = extractAvatarObjectPath(previousAvatarUrl);
  if (previousPath && previousPath !== objectPath) {
    const { error: removeError } = await supabase.storage.from(AVATAR_BUCKET).remove([previousPath]);
    if (removeError) {
      console.warn("[profile] failed to remove previous avatar object", removeError);
    }
  }

  return {
    objectPath,
    avatarUrl: publicData.publicUrl,
  };
}

export async function clearUserAvatar(_userId: string, avatarUrl?: string | null): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  const objectPath = extractAvatarObjectPath(avatarUrl);
  if (objectPath) {
    const { error: removeError } = await supabase.storage.from(AVATAR_BUCKET).remove([objectPath]);
    if (removeError) {
      console.warn("[profile] failed to remove old avatar object", removeError);
    }
  }
}

async function insertTrainingPlanRecords(userId: string, plan: TrainingPlan, setActive = true): Promise<void> {
  const supabase = getSupabaseBrowserClient();

  if (setActive) {
    const { error: clearActiveError } = await supabase
      .from("training_plans")
      .update({ is_active: false, updated_at: nowIso() })
      .eq("user_id", userId);

    if (clearActiveError) {
      throw clearActiveError;
    }
  }

  const { error: upsertPlanError } = await supabase.from("training_plans").upsert(
    {
      id: plan.id,
      user_id: userId,
      name: plan.name,
      notes: plan.notes || "",
      is_active: setActive ? true : plan.isActive,
      created_at: plan.createdAt || nowIso(),
      updated_at: nowIso(),
    },
    { onConflict: "id" },
  );

  if (upsertPlanError) {
    throw upsertPlanError;
  }

  const { error: deleteWeeksError } = await supabase
    .from("training_plan_weeks")
    .delete()
    .eq("training_plan_id", plan.id);

  if (deleteWeeksError) {
    throw deleteWeeksError;
  }

  if (plan.weeks.length === 0) {
    return;
  }

  const weekRows = plan.weeks.map((week) => ({
    id: week.id,
    training_plan_id: plan.id,
    week_number: week.weekNumber,
  }));

  const { error: insertWeeksError } = await supabase.from("training_plan_weeks").insert(weekRows);
  if (insertWeeksError) {
    throw insertWeeksError;
  }

  const dayRows = plan.weeks.flatMap((week) =>
    week.days.map((day) => ({
      id: day.id,
      week_id: week.id,
      day_number: day.dayNumber,
      title: day.title,
      notes: day.notes,
    })),
  );

  if (dayRows.length > 0) {
    const { error: insertDaysError } = await supabase.from("training_plan_days").insert(dayRows);
    if (insertDaysError) {
      throw insertDaysError;
    }
  }

  const exerciseRows = plan.weeks.flatMap((week) =>
    week.days.flatMap((day) =>
      day.exercises.map((exercise) => ({
        id: exercise.id,
        day_id: day.id,
        name: exercise.name,
        sets: exercise.sets,
        rep_range: exercise.repRange,
        target_rpe: exercise.targetRpe,
        notes: exercise.notes,
        alternative_exercises: exercise.alternativeExercises ?? [],
      })),
    ),
  );

  if (exerciseRows.length > 0) {
    const { error: insertExercisesError } = await supabase
      .from("training_plan_exercises")
      .insert(exerciseRows);
    if (insertExercisesError) {
      throw insertExercisesError;
    }
  }
}

export async function setActiveTrainingPlan(userId: string, planId: string): Promise<void> {
  const supabase = getSupabaseBrowserClient();

  const { error: clearError } = await supabase
    .from("training_plans")
    .update({ is_active: false, updated_at: nowIso() })
    .eq("user_id", userId);

  if (clearError) {
    throw clearError;
  }

  const { error: setError } = await supabase
    .from("training_plans")
    .update({ is_active: true, updated_at: nowIso() })
    .eq("id", planId)
    .eq("user_id", userId);

  if (setError) {
    throw setError;
  }
}

export async function deleteTrainingPlan(userId: string, planId: string): Promise<DeleteTrainingPlanResult> {
  const supabase = getSupabaseBrowserClient();

  const { data: planRows, error: queryError } = await supabase
    .from("training_plans")
    .select("id, is_active, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (queryError) {
    throw queryError;
  }

  const targetPlan = (planRows ?? []).find((row) => String(row.id) === planId);
  if (!targetPlan) {
    throw new Error("Training plan not found or already deleted.");
  }

  const { error: deleteError } = await supabase
    .from("training_plans")
    .delete()
    .eq("id", planId)
    .eq("user_id", userId);

  if (deleteError) {
    throw deleteError;
  }

  if (!targetPlan.is_active) {
    const currentActive = (planRows ?? []).find(
      (row) => Boolean(row.is_active) && String(row.id) !== planId,
    );
    return {
      deletedPlanId: planId,
      nextActivePlanId: currentActive ? String(currentActive.id) : null,
    };
  }

  const fallbackPlan = (planRows ?? []).find((row) => String(row.id) !== planId);
  if (!fallbackPlan) {
    return {
      deletedPlanId: planId,
      nextActivePlanId: null,
    };
  }

  const { error: clearError } = await supabase
    .from("training_plans")
    .update({ is_active: false, updated_at: nowIso() })
    .eq("user_id", userId);

  if (clearError) {
    throw clearError;
  }

  const { error: setError } = await supabase
    .from("training_plans")
    .update({ is_active: true, updated_at: nowIso() })
    .eq("id", fallbackPlan.id)
    .eq("user_id", userId);

  if (setError) {
    throw setError;
  }

  return {
    deletedPlanId: planId,
    nextActivePlanId: String(fallbackPlan.id),
  };
}

export async function upsertUserSettings(userId: string, settings: UserSettings): Promise<void> {
  const supabase = getSupabaseBrowserClient();

  const { error } = await supabase.from("user_settings").upsert(
    {
      user_id: userId,
      gender: settings.gender,
      age: settings.age,
      fitness_goal: settings.fitnessGoal,
      training_experience: settings.trainingExperience,
      training_location: settings.trainingLocation,
      available_equipment: settings.availableEquipment,
      session_duration_minutes: settings.sessionDurationMinutes,
      diet_preference: settings.dietPreference,
      food_restrictions: settings.foodRestrictions,
      injury_notes: settings.injuryNotes,
      lifestyle_notes: settings.lifestyleNotes,
      height: settings.height,
      current_weight: settings.currentWeight,
      target_weight: settings.targetWeight,
      weekly_training_days: settings.weeklyTrainingDays,
      calorie_target: settings.calorieTarget,
      protein_target: settings.proteinTarget,
      target_weekly_loss_min: settings.targetWeeklyLossMin,
      target_weekly_loss_max: settings.targetWeeklyLossMax,
      updated_at: nowIso(),
    },
    { onConflict: "user_id" },
  );

  if (error) {
    throw error;
  }
}

export async function saveTrainingPlan(userId: string, plan: TrainingPlan): Promise<void> {
  await insertTrainingPlanRecords(userId, plan, true);
}

export async function saveTrainingPlanAsInactive(userId: string, plan: TrainingPlan): Promise<void> {
  await insertTrainingPlanRecords(userId, plan, false);
}

export async function appendAiGenerationHistoryForUser(
  userId: string,
  payload: {
    training: GuestAiHistoryItem[];
    nutrition: GuestAiHistoryItem[];
    profileSnapshot?: Record<string, unknown>;
  },
): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  const now = nowIso();
  const profileJson = payload.profileSnapshot ?? {};

  const trainingRows = payload.training.map((item) => ({
    user_id: userId,
    goal_type: item.goal_type ?? "fat_loss",
    input_profile_json: profileJson,
    input_constraints_json: {},
    model_name: item.model_name || "deepseek-v4-flash",
    prompt_version: item.prompt_version || "GUEST_V1",
    raw_response_json: item.raw_response_json ?? null,
    parsed_plan_json: item.parsed_plan_json ?? null,
    status: item.status || "success",
    error_message: item.error_message ?? null,
    created_at: item.created_at || now,
    updated_at: now,
  }));

  if (trainingRows.length > 0) {
    const { error } = await supabase.from("ai_training_plan_generations").insert(trainingRows);
    if (error) {
      throw error;
    }
  }

  const nutritionRows = payload.nutrition.map((item) => ({
    user_id: userId,
    goal_type: item.goal_type ?? "fat_loss",
    input_profile_json: profileJson,
    input_constraints_json: {},
    model_name: item.model_name || "deepseek-v4-flash",
    prompt_version: item.prompt_version || "GUEST_V1",
    raw_response_json: item.raw_response_json ?? null,
    parsed_plan_json: item.parsed_plan_json ?? null,
    status: item.status || "success",
    error_message: item.error_message ?? null,
    created_at: item.created_at || now,
    updated_at: now,
  }));

  if (nutritionRows.length > 0) {
    const { error } = await supabase.from("ai_nutrition_plan_generations").insert(nutritionRows);
    if (error) {
      throw error;
    }
  }
}

export async function upsertWorkoutLog(userId: string, log: WorkoutLog): Promise<void> {
  if (log.source === "session") throw new Error("Session records must use the today transaction path");
  // Validate before any write; guest migrations and imported backups use this path too.
  const exercises = log.exercises.map(normalizeExerciseActuals);
  const supabase = getSupabaseBrowserClient();

  const workoutLogId = log.id || generateId("workout");

  const { error: upsertLogError } = await supabase.from("workout_logs").upsert(
    {
      id: workoutLogId,
      user_id: userId,
      date: log.date,
      training_plan_id: log.trainingPlanId,
      week_number: log.weekNumber,
      day_number: log.dayNumber,
      duration_minutes: log.durationMinutes,
      completed: log.completed,
      notes: log.notes,
      created_at: log.createdAt || nowIso(),
    },
    { onConflict: "id" },
  );

  if (upsertLogError) {
    throw upsertLogError;
  }

  const { error: deleteExercisesError } = await supabase
    .from("workout_log_exercises")
    .delete()
    .eq("workout_log_id", workoutLogId);

  if (deleteExercisesError) {
    throw deleteExercisesError;
  }

  if (log.exercises.length === 0) {
    return;
  }

  const exerciseRows = exercises.map((exercise, index) => ({
    id: exercise.id || `${workoutLogId}-ex-${index + 1}`,
    workout_log_id: workoutLogId,
    exercise_plan_id: exercise.exercisePlanId,
    name: exercise.name,
    actual_weight: exercise.actualWeight,
    actual_reps: exercise.actualReps,
    actual_rpe: exercise.actualRpe,
    completed: exercise.completed,
  }));

  const { error: insertExercisesError } = await supabase
    .from("workout_log_exercises")
    .insert(exerciseRows);

  if (insertExercisesError) {
    throw insertExercisesError;
  }
}

type FoodLogInput = Omit<FoodLog, "userId" | "createdAt"> & { createdAt?: string };

export async function upsertFoodLog(userId: string, log: FoodLogInput): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  const id = log.id || generateId("food");

  const { error } = await supabase.from("food_logs").upsert(
    {
      id,
      user_id: userId,
      date: log.date,
      meal_type: log.mealType,
      food_name: log.foodName,
      calories: log.calories,
      protein: log.protein,
      created_at: log.createdAt || nowIso(),
    },
    { onConflict: "id" },
  );

  if (error) {
    throw error;
  }
}

export async function removeFoodLog(userId: string, id: string): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  const { error } = await supabase.from("food_logs").delete().eq("id", id).eq("user_id", userId);

  if (error) {
    throw error;
  }
}

type BodyMetricLogInput = Omit<BodyMetricLog, "userId" | "createdAt"> & { createdAt?: string };

export async function upsertBodyMetricLog(userId: string, log: BodyMetricLogInput): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  const id = log.id || generateId("body");

  const { error } = await supabase.from("body_metric_logs").upsert(
    {
      id,
      user_id: userId,
      date: log.date,
      weight: log.weight,
      waist: log.waist,
      notes: log.notes ?? "",
      created_at: log.createdAt || nowIso(),
    },
    { onConflict: "id" },
  );

  if (error) {
    throw error;
  }
}

export async function removeBodyMetricLog(userId: string, id: string): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  const { error } = await supabase
    .from("body_metric_logs")
    .delete()
    .eq("id", id)
    .eq("user_id", userId);

  if (error) {
    throw error;
  }
}

async function fetchPlanBundle(userId: string, signal = new AbortController().signal): Promise<{
  activePlan: TrainingPlan;
  planList: TrainingPlanSummary[];
}> {
  const supabase = getSupabaseBrowserClient();

  const { data: planRows, error: planError } = await supabase
    .from("training_plans")
    .select("id, user_id, name, notes, is_active, created_at, updated_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false }).abortSignal(signal);

  if (planError) {
    throw planError;
  }

  const list = (planRows ?? []).map((row) => ({
    id: String(row.id),
    userId: String(row.user_id),
    name: String(row.name),
    notes: String(row.notes ?? ""),
    isActive: Boolean(row.is_active),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  }));

  const activeRow = planRows?.find((row) => row.is_active) ?? planRows?.[0] ?? null;
  if (!activeRow) {
    return {
      activePlan: createEmptyTrainingPlan(userId),
      planList: [],
    };
  }

  const { data: weekRows, error: weekError } = await supabase
    .from("training_plan_weeks")
    .select("id, training_plan_id, week_number")
    .eq("training_plan_id", activeRow.id)
    .order("week_number", { ascending: true }).abortSignal(signal);

  if (weekError) {
    throw weekError;
  }

  const weekIds = (weekRows ?? []).map((row) => row.id);
  const { data: dayRows, error: dayError } = weekIds.length
    ? await supabase
        .from("training_plan_days")
        .select("id, week_id, day_number, title, notes")
        .in("week_id", weekIds).abortSignal(signal)
    : { data: [], error: null };

  if (dayError) {
    throw dayError;
  }

  const dayIds = (dayRows ?? []).map((row) => row.id);
  const exerciseRows: LogRow[] = [];
  // A full 16-week plan can contain 2,240 exercises. Keep each filter short
  // and each normal batch below one page (24 days × 20 exercises).
  for (let i = 0; i < dayIds.length; i += 24) {
    const batch = dayIds.slice(i, i + 24);
    const exercises = await readPages((start, end) => supabase
      .from("training_plan_exercises")
      .select("id, day_id, name, sets, rep_range, target_rpe, notes, alternative_exercises", { count: "exact" })
      .in("day_id", batch)
      .order("id").range(start, end).abortSignal(signal), { boundedPlanBatch: true });
    if (exercises.some(row => !batch.includes(row.day_id))) throw new Error("Unexpected plan exercise");
    exerciseRows.push(...exercises);
  }

  const activePlan = buildTrainingPlan(
    userId,
    activeRow as Record<string, unknown>,
    (weekRows ?? []) as Record<string, unknown>[],
    (dayRows ?? []) as Record<string, unknown>[],
    exerciseRows,
  );

  return {
    activePlan,
    planList: list,
  };
}

export async function ensureUserBootstrap(userId: string, email: string): Promise<UserProfile> {
  const profile = await ensureUserProfile(userId, email, "zh-CN");

  const supabase = getSupabaseBrowserClient();

  const { data: settingsRow, error: settingsError } = await supabase
    .from("user_settings")
    .select("user_id")
    .eq("user_id", userId)
    .maybeSingle();

  if (settingsError) {
    throw settingsError;
  }

  if (!settingsRow) {
    await upsertUserSettings(userId, createDefaultSettings(userId));
  }

  // A real sign-in must never invent a plan or observed health records. The
  // reader already provides an empty-plan view; demo data stays in demo mode.

  return profile;
}

// Server sessions can span midnight or several days. The legacy form's
// 600-minute entry limit must not prevent exporting a confirmed session.
const sessionHistorySchema = workoutLogSchema.extend({
  source: z.literal("session"),
  date: z.iso.date(),
  createdAt: z.iso.datetime(),
  durationMinutes: z.number().int().nonnegative(),
});

type LogRow = Record<string, unknown>;

// Legacy tables require these fields. Reject missing values before the
// dashboard mappers could turn a partial response into reported zeroes.
const storedMeasurement = z.union([z.number(), z.string().trim().min(1).pipe(z.coerce.number())]);
const storedMetrics = {
  body_metric_logs: z.object({ weight: storedMeasurement, waist: storedMeasurement }),
  food_logs: z.object({ calories: storedMeasurement, protein: storedMeasurement }),
};

/** A PostgREST page can be smaller than requested. Without an exact total,
 * read unbounded logs until an empty page. Reject overlapping or incomplete pages. */
async function readPages(read: (start: number, end: number) => PromiseLike<{
  data: LogRow[] | null; count: number | null; error: unknown;
}>, options: { boundedPlanBatch?: boolean } = {}): Promise<LogRow[]> {
  const pageSize = 500;
  const rows: LogRow[] = [];
  const seen = new Set<string>();
  let total: number | undefined;
  for (;;) {
    const { data, count, error } = await read(rows.length, rows.length + pageSize - 1);
    if (error) throw error;
    if (!Array.isArray(data)) throw new Error("Missing log data");
    if (count !== null && Number.isSafeInteger(count)) {
      if (total !== undefined && total !== count) throw new Error("Log count changed during export");
      total = count;
    }
    for (const row of data) {
      if (typeof row.id !== "string" || !row.id || seen.has(row.id)) throw new Error("Invalid or repeated log ID");
      seen.add(row.id);
      rows.push(row);
    }
    if (total !== undefined && (rows.length > total || (!data.length && rows.length < total))) {
      throw new Error("Incomplete log export");
    }
    if (!data.length || rows.length === total) return rows;
    if (options.boundedPlanBatch && total === undefined && data.length < pageSize) return rows;
  }
}

export async function fetchUserDataBundle(userId: string, options: {strict?: boolean; exportSignal?: AbortSignal} = {}): Promise<UserDataBundle> {
  const supabase = getSupabaseBrowserClient();
  const signal = options.exportSignal ?? (options.strict ? AbortSignal.timeout(15000) : new AbortController().signal);
  const sessionResponse = await fetch("/api/workout-sessions/history", { cache: "no-store", headers: {"X-Workout-Owner":userId}, signal });
  if (!sessionResponse.ok) throw new Error("Unable to load session history");
  const history: unknown = await sessionResponse.json();
  const sessionLogs = options.exportSignal
    ? z.array(sessionHistorySchema.extend({ userId: z.literal(userId) })).parse(history)
    : history as WorkoutLog[];

  const { data: settingsRow, error: settingsError } = await supabase
    .from("user_settings")
    .select("*")
    .eq("user_id", userId)
    .abortSignal(signal).maybeSingle();

  if (settingsError) {
    throw settingsError;
  }
  if (options.exportSignal && settingsRow && settingsRow.user_id !== userId) throw new Error("Export account changed");

  let activePlan = createEmptyTrainingPlan(userId);
  let planList: TrainingPlanSummary[] = [];
  try {
    const bundle = await fetchPlanBundle(userId,signal);
    activePlan = bundle.activePlan;
    planList = bundle.planList;
  } catch (planError) {
    if (options.strict) throw planError;
    console.error("[data-repository] fetchPlanBundle failed, fallback to empty plan", planError);
  }

  async function readLogs(table: "workout_logs" | "workout_log_exercises" | "food_logs" | "body_metric_logs",
    workoutIds: unknown[] = []): Promise<LogRow[]> {
    const query = () => {
      const request = supabase.from(table).select("*", options.exportSignal ? { count: "exact" } : {});
      return table === "workout_log_exercises"
        ? request.in("workout_log_id", workoutIds)
        : request.eq("user_id", userId).order("date", { ascending: false });
    };
    if (options.exportSignal) {
      const rows = await readPages((start, end) => query().order("id").range(start, end).abortSignal(signal));
      if (table === "food_logs" || table === "body_metric_logs") {
        for (const row of rows) storedMetrics[table].parse(row);
      }
      return rows;
    }
    const { data, error } = await query().abortSignal(signal);
    if (error) throw error;
    return data ?? [];
  }

  let workoutRows: LogRow[] = [];
  let workoutExerciseRows: LogRow[] = [];
  try {
    workoutRows = await readLogs("workout_logs");
    const workoutIds = workoutRows.map(row => row.id);
    // Keep each export's PostgREST filter within normal request URL lengths.
    const batchSize = options.exportSignal ? 40 : workoutIds.length;
    for (let i = 0; i < workoutIds.length; i += batchSize) {
      const batch = workoutIds.slice(i, i + batchSize);
      const exercises = await readLogs("workout_log_exercises", batch);
      if (options.exportSignal && exercises.some(row => !batch.includes(row.workout_log_id))) {
        throw new Error("Exercise does not belong to the requested workouts");
      }
      workoutExerciseRows.push(...exercises);
    }
  } catch (workoutQueryError) {
    if (options.strict) throw workoutQueryError;
    console.error("[data-repository] workout query failed, fallback to empty workout logs", workoutQueryError);
    workoutRows = [];
    workoutExerciseRows = [];
  }

  let foodRows: LogRow[] = [];
  try {
    foodRows = await readLogs("food_logs");
  } catch (foodQueryError) {
    if (options.strict) throw foodQueryError;
    console.error("[data-repository] food query failed, fallback to empty nutrition logs", foodQueryError);
    foodRows = [];
  }

  let bodyRows: LogRow[] = [];
  try {
    bodyRows = await readLogs("body_metric_logs");
  } catch (bodyQueryError) {
    if (options.strict) throw bodyQueryError;
    console.error("[data-repository] body query failed, fallback to empty body logs", bodyQueryError);
    bodyRows = [];
  }

  return {
    snapshot: {
      settings: normalizeSettings(settingsRow as Record<string, unknown> | null, userId),
      trainingPlan: activePlan,
      workoutLogs: [...mapWorkoutLogs(workoutRows, workoutExerciseRows), ...sessionLogs].sort((a,b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
      foodLogs: mapFoodLogs(foodRows),
      bodyMetricLogs: mapBodyLogs(bodyRows),
      quickFoods: defaultQuickFoods,
    },
    planList,
  };
}

const personalRecordSchema = guestFactSchema.extend({
  undo: z.object({ id: z.uuid(), createdAt: z.iso.datetime() }).strict().nullable(),
  model: z.object({
    provider: z.string(),
    model: z.string(),
    sourceTexts: z.array(z.string()),
    version: z.literal("coach-v1"),
  }).strict().optional(),
});

export async function exportUserData(userId: string): Promise<AppDataSnapshot & { personalRecords: PersonalRecord[] }> {
  const signal = AbortSignal.timeout(60_000);
  const { snapshot, planList } = await fetchUserDataBundle(userId, { strict: true, exportSignal: signal });
  for (const rows of [planList, snapshot.bodyMetricLogs, snapshot.foodLogs, snapshot.workoutLogs]) {
    if (rows.some(row => row.userId !== userId)) throw new Error("Export account changed");
  }
  const response = await fetch("/api/personal-records", {
    headers: { "X-Workout-Owner": userId },
    cache: "no-store",
    signal,
  });
  if (!response.ok) throw new Error("Could not export personal records");
  const personalRecords = z.array(personalRecordSchema).parse(await response.json());
  return { ...snapshot, personalRecords };
}

