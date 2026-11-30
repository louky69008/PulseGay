#!/usr/bin/env python3
from pathlib import Path

root = Path(__file__).resolve().parents[1]
src_path = root / "app" / "pulse.tsx"
# Prefer backup if already split mid-way
backup = root / "app" / "pulse.tsx.bak"
if not backup.exists():
    backup.write_text(src_path.read_text())
text = backup.read_text()
lines = text.splitlines(keepends=True)


def sl(a: int, b: int) -> str:
    return "".join(lines[a - 1 : b])


types = '''import type { DiscoveryMember } from "./discovery";
import type { ProfileDetails, SubscriptionTier } from "../lib/profile-options";
import type { SubscriptionRights } from "../lib/subscriptions";
import type { Advertisement } from "../lib/advertisements";
import type { ThemedRoom } from "../lib/rooms";

''' + sl(43, 173)

for name in [
    "Account",
    "Chill",
    "Application",
    "Member",
    "Match",
    "Notice",
    "ProfileView",
    "Data",
    "Message",
    "ApiResponse",
    "ClosedMatchMessage",
    "ProfileDraft",
    "Tab",
]:
    types = types.replace(f"type {name}", f"export type {name}")
types = types.replace("export export type Data", "export type Data")
(root / "app" / "pulse-types.ts").write_text(types)

ui = '''"use client";

import type { ReactNode } from "react";
import type { DiscoveryMember } from "./discovery";

''' + sl(174, 319)

for name in [
    "tabs",
    "mobileTabs",
    "empty",
    "categories",
    "predefinedPhrases",
    "PROFILE_TAGS",
]:
    ui = ui.replace(f"const {name}", f"export const {name}", 1)
ui = ui.replace("const categoryLabel", "export const categoryLabel", 1)
ui = ui.replace("function formatDate", "export function formatDate", 1)
ui = ui.replace("function gifUrl", "export function gifUrl", 1)
ui = ui.replace("function CheckGrid", "export function CheckGrid", 1)
ui = ui.replace("function MemberAvatar", "export function MemberAvatar", 1)
ui = ui.replace("function ageAllowed", "export function ageAllowed", 1)
# empty uses Data type
ui = ui.replace(
    'export const empty: Data =',
    'import type { Data, Tab } from "./pulse-types";\n\nexport const empty: Data =',
    1,
)
# tabs uses Tab
if "import type { Data, Tab }" not in ui:
    ui = 'import type { Data, Tab } from "./pulse-types";\n' + ui
(root / "app" / "pulse-ui.tsx").write_text(ui)

onboarding = '''"use client";

import type { FormEvent } from "react";
import type { ProfileDraft } from "./pulse-types";
import { PROFILE_TAGS } from "./pulse-ui";

export ''' + sl(3135, 3252).lstrip()
(root / "app" / "pulse-onboarding.tsx").write_text(onboarding)

create = '''"use client";

import type { FormEvent } from "react";
import { AFTER_LISTING_KINDS } from "../lib/rooms";
import { categories } from "./pulse-ui";

export ''' + sl(3254, 3399).lstrip()
(root / "app" / "pulse-create-form.tsx").write_text(create)

main = '''"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { Home, Search, Heart, MapPin, MessageSquare, UserRound, X } from "lucide-react";
import { Discovery, type DiscoveryMember } from "./discovery";
import { ProfileSections } from "./profile-sections";
import {
  CHAT_ORDER_OPTIONS,
  DEFAULT_PROFILE_DETAILS,
  ETHNICITY_OPTIONS,
  GENDER_OPTIONS,
  HEALTH_OPTIONS,
  HIV_STATUS_OPTIONS,
  IDENTITY_OPTIONS,
  LOOKING_FOR_OPTIONS,
  MEETING_PLACES,
  MORE_GENDER_OPTIONS,
  MORPHOLOGY_OPTIONS,
  NSFW_OPTIONS,
  POSITION_OPTIONS,
  PROTECTION_OPTIONS,
  RELATIONSHIP_OPTIONS,
  SUBSCRIPTION_PLANS,
  TRIBES,
  parseProfileDetails,
  type ProfileDetails,
  type SubscriptionTier,
} from "../lib/profile-options";
import { socialHref } from "../lib/social-links";
import { subscriptionRights, type SubscriptionRights } from "../lib/subscriptions";
import { HOUSE_AD, type Advertisement } from "../lib/advertisements";
import { AFTER_LISTING_KINDS, type ProfileRoom, type ThemedRoom } from "../lib/rooms";
import { RoomNavigation } from "./components/room-navigation";
import type {
  Account,
  Application,
  Chill,
  ClosedMatchMessage,
  Data,
  Match,
  Member,
  Message,
  Notice,
  ProfileDraft,
  ProfileView,
  Tab,
  ApiResponse,
} from "./pulse-types";
import {
  CheckGrid,
  MemberAvatar,
  PROFILE_TAGS,
  ageAllowed,
  categories,
  categoryLabel,
  empty,
  formatDate,
  gifUrl,
  mobileTabs,
  predefinedPhrases,
  tabs,
} from "./pulse-ui";
import { Onboarding } from "./pulse-onboarding";
import { CreateForm } from "./pulse-create-form";
import "./matches.css";

''' + sl(321, 3133) + "\nexport { PulseApp };\n"

src_path.write_text(main)
print("pulse.tsx lines", main.count("\n") + 1)
print("types", (root / "app" / "pulse-types.ts").stat().st_size)
print("ui", (root / "app" / "pulse-ui.tsx").stat().st_size)
print("onboarding", (root / "app" / "pulse-onboarding.tsx").stat().st_size)
print("create", (root / "app" / "pulse-create-form.tsx").stat().st_size)
