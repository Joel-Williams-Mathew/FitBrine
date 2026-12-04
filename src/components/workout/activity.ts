import { Anchor, Dumbbell, Footprints, PersonStanding, Route, type LucideIcon } from "lucide-react";
import { formatDistanceKm, isDistanceActivity } from "@/domain/stride";
import type { ActivityType, Workout } from "@/domain/types";
import { formatNumber } from "@/lib/utils";

export interface ActivityMeta {
  type: ActivityType;
  label: string;
  short: string;
  description: string;
  icon: LucideIcon;
  color: string;
  unit: string;
}

export const ACTIVITY_META: Record<ActivityType, ActivityMeta> = {
  pushups: {
    type: "pushups",
    label: "Pushups",
    short: "PUSH",
    description: "Bodyweight pressing volume",
    icon: PersonStanding,
    color: "#38BDF8",
    unit: "reps",
  },
  pullups: {
    type: "pullups",
    label: "Pullups",
    short: "PULL",
    description: "Vertical pulling volume",
    icon: Anchor,
    color: "#A78BFA",
    unit: "reps",
  },
  gym: {
    type: "gym",
    label: "Gym Workout",
    short: "GYM",
    description: "1 gym day · +30 XP",
    icon: Dumbbell,
    color: "#22C55E",
    unit: "session",
  },
  run: {
    type: "run",
    label: "Running",
    short: "RUN",
    description: "Distance & steps · +25 XP",
    icon: Route,
    color: "#F97316",
    unit: "km",
  },
  walk: {
    type: "walk",
    label: "Walking",
    short: "WALK",
    description: "Distance & steps · +15 XP",
    icon: Footprints,
    color: "#14B8A6",
    unit: "km",
  },
};

export const ACTIVITY_ORDER: ActivityType[] = ["pushups", "pullups", "gym", "run", "walk"];

/** Primary value + caption shown in compact workout lists. */
export function workoutAmount(workout: Workout): { value: string; unit: string } {
  if (workout.activityType === "gym") {
    return { value: "GYM DAY", unit: "1 session" };
  }
  if (isDistanceActivity(workout.activityType)) {
    return {
      value: formatDistanceKm(workout.distanceKm ?? 0),
      unit: `${formatNumber(workout.steps ?? 0)} steps`,
    };
  }
  return {
    value: `+${formatNumber(workout.repetitions)}`,
    unit: ACTIVITY_META[workout.activityType].unit,
  };
}
