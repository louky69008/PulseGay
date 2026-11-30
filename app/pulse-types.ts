import type { DiscoveryMember } from "./discovery";
import type { ProfileDetails, SubscriptionTier } from "../lib/profile-options";
import type { SubscriptionRights } from "../lib/subscriptions";
import type { Advertisement } from "../lib/advertisements";
import type { ThemedRoom } from "../lib/rooms";

export type Account = {
  id: string;
  pseudo: string;
  bio: string | null;
  city: string | null;
  age: number;
  showAge?: boolean;
  xHandle?: string;
  snapchatHandle?: string;
  instagramHandle?: string;
  facebookHandle?: string;
  identity?: string;
  identityConsent?: boolean;
  healthPreference?: string;
  healthConsent?: boolean;
  photo?: string | null;
  tags?: string[];
  distance?: number | null;
  details?: ProfileDetails;
  subscriptionTier?: SubscriptionTier;
  rights?: SubscriptionRights;
  rooms?: ThemedRoom[];
  subscriptionUntil?: string | null;
  incognito?: boolean;
  role?: string;
  phrases?: string[];
  photos?: DiscoveryMember["photos"];
};
export type Chill = {
  id: string;
  title: string;
  description: string;
  category: string;
  listing_kind?: "host" | "looking";
  city: string;
  district: string | null;
  starts_at: string;
  capacity: number;
  taken: number;
  owner_id: string;
  organizer: string;
  application_id?: string | null;
  status?: string | null;
  cancelled_at?: string | null;
  address?: string | null;
};
export type Application = {
  id: string;
  chill_id: string;
  title: string;
  applicant_id: string;
  pseudo: string;
  note: string | null;
  status: string;
};
export type Member = DiscoveryMember & { distance?: number | null };
export type Match = {
  id: string;
  pseudo: string;
  photo: string | null;
  photoOffset?: string;
  city: string | null;
  age: number | null;
  online: boolean;
  last_message: string | null;
  last_message_at: string | null;
};
export type Notice = {
  id?: string;
  chill_id?: string;
  title?: string;
  status?: string;
  cancelled_at?: string | null;
  decided_at?: string | null;
};
export type ProfileView = {
  id: string;
  pseudo: string;
  city: string | null;
  photo: string | null;
  viewed_at: string;
};
export type Data = {
  account: Account | null;
  chills: Chill[];
  applications: Application[];
  members: Member[];
  likedMembers?: Member[];
  matches: Match[];
  notifications: Notice[];
  advertisements?: Advertisement[];
};
export type Message = {
  id: string;
  sender_id: string;
  body: string;
  kind?: string;
  metadata?: string | null;
  attachments?: Array<{ id: string; url: string; content_type: string }>;
  read_at?: string | null;
  created_at: string;
};
export type ApiResponse = Partial<Data> & { error?: string; messages?: Message[]; typingPeer?: boolean; translation?: string | null; rights?: SubscriptionRights & { canSendText: boolean } };
export type ClosedMatchMessage = { id: string; pseudo: string; created_at: string };
export type ProfileDraft = {
  pseudo: string;
  bio: string;
  city: string;
  birthdate: string;
  consent: boolean;
  showAge: boolean;
  xHandle: string;
  snapchatHandle: string;
  instagramHandle: string;
  facebookHandle: string;
  identity: string;
  identityConsent: boolean;
  healthPreference: string;
  healthConsent: boolean;
  tags: string[];
  details: ProfileDetails;
};
export type Tab =
  | "discover"
  | "create"
  | "requests"
  | "messages"
  | "members"
  | "profile"
  | "likes"
  | "notifications";
