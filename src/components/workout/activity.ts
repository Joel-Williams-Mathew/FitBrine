import { Anchor, Dumbbell, PersonStanding, type LucideIcon } from "lucide-react";
import type { ActivityType } from "@/domain/types";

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
};

export const ACTIVITY_ORDER: ActivityType[] = ["pushups", "pullups", "gym"];
