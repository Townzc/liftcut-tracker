"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { LoaderCircle } from "lucide-react";

import { NumericInput } from "@/components/shared/numeric-input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { normalizeActionError } from "@/lib/error-utils";
import { isBasicProfileComplete } from "@/lib/profile-completion";
import { userSettingsSchema } from "@liftcut/core/schemas";
import { useTrackerStore } from "@/store/use-tracker-store";
import type { UserSettings } from "@liftcut/core/types";

const profileFields = [
  { key: "age", max: 120 },
  { key: "height", max: 260 },
  { key: "currentWeight", max: 300 },
  { key: "targetWeight", max: 300 },
  { key: "weeklyTrainingDays", max: 7 },
] as const;
type NumericField = (typeof profileFields)[number]["key"];
type Edits = Partial<Record<NumericField, number | null> & Pick<UserSettings, "gender">>;

export function OnboardingPage() {
  const t = useTranslations("onboarding");
  const tCommon = useTranslations("common");

  const settings = useTrackerStore((state) => state.settings);
  const trackerLoading = useTrackerStore((state) => state.loading);
  const ensureUserId = useTrackerStore((state) => state.ensureUserId);
  const updateSettings = useTrackerStore((state) => state.updateSettings);

  const [edits, setEdits] = useState<Edits>({});
  const draft = { ...settings, ...edits };
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const genderOptions = useMemo<Array<{ value: UserSettings["gender"]; label: string }>>(
    () => [
      { value: "male", label: t("genderMale") },
      { value: "female", label: t("genderFemale") },
      { value: "other", label: t("genderOther") },
      { value: "unknown", label: t("genderUnknown") },
    ],
    [t],
  );

  const updateField = <K extends keyof Edits>(key: K, value: Edits[K]) => {
    setEdits((prev) => ({ ...prev, [key]: value }));
    setError(null);
  };

  const handleSubmit = async () => {
    setLoading(true);
    setError(null);

    try {
      const invalid = profileFields.find(({ key, max }) => {
        const value = draft[key];
        return value == null || !Number.isFinite(value) || value <= 0 || value > max;
      });
      if (invalid) {
        setError(t("invalidField", { field: t(invalid.key), max: invalid.max }));
        return;
      }
      const parsed = userSettingsSchema.safeParse(draft);
      if (!parsed.success || !isBasicProfileComplete(parsed.data)) {
        setError(t("saveFailed"));
        return;
      }

      const resolvedUserId = await ensureUserId();
      await updateSettings({
        ...parsed.data,
        userId: resolvedUserId,
        updatedAt: new Date().toISOString(),
      });

      window.location.replace("/");
    } catch (submitError) {
      console.error(submitError);
      setError(
        normalizeActionError(submitError, {
          fallback: t("saveFailed"),
          authMessage: tCommon("authRequired"),
        }),
      );
    } finally {
      setLoading(false);
    }
  };

  const isBusy = loading || trackerLoading;

  return (
    <div className="mx-auto w-full max-w-2xl py-2">
      <Card className="border-slate-200/80 bg-white/95 dark:border-slate-700/50 dark:bg-slate-800/90">
        <CardHeader>
          <CardTitle>{t("title")}</CardTitle>
          <CardDescription>{t("description")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="initial-gender">{t("gender")}</Label>
              <Select
                items={genderOptions}
                value={draft.gender}
                onValueChange={(value) => updateField("gender", value as UserSettings["gender"])}
                disabled={isBusy}
              >
                <SelectTrigger id="initial-gender" className="w-full" aria-label={t("gender")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {genderOptions.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {profileFields.map(({ key, max }) => (
              <div className="space-y-1" key={key}>
                <Label htmlFor={`initial-${key}`}>{t(key)}</Label>
                <NumericInput
                  id={`initial-${key}`}
                  nullable
                  value={draft[key] || null}
                  allowDecimal={key !== "weeklyTrainingDays" && key !== "age"}
                  onValueChange={(value) => updateField(key, value)}
                  min={0}
                  max={max}
                  disabled={isBusy}
                />
              </div>
            ))}
          </div>

          <Button className="w-full" onClick={handleSubmit} disabled={isBusy}>
            {loading ? <LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> : null}
            {loading ? t("saving") : t("saveAndEnter")}
          </Button>

          {error ? <p role="alert" className="text-sm text-rose-700 dark:text-rose-400">{error}</p> : null}
        </CardContent>
      </Card>
    </div>
  );
}
