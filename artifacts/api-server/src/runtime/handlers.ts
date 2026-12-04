import * as route0 from "../product/app/api/admin/advertisements/image/route";
import * as route1 from "../product/app/api/admin/advertisements/route";
import * as route2 from "../product/app/api/admin/settings/route";
import * as route3 from "../product/app/api/admin/users/route";
import * as route4 from "../product/app/api/advertisements/image/route";
import * as route5 from "../product/app/api/ai/describe-chill/route";
import * as route6 from "../product/app/api/ai/suggest-tags/route";
import * as route7 from "../product/app/api/album/route";
import * as route8 from "../product/app/api/album-photo/route";
import * as route9 from "../product/app/api/auth/forgot/route";
import * as route10 from "../product/app/api/auth/login/route";
import * as route11 from "../product/app/api/auth/logout/route";
import * as route12 from "../product/app/api/auth/register/route";
import * as route13 from "../product/app/api/auth/reset/route";
import * as route14 from "../product/app/api/auth/verify/request/route";
import * as route15 from "../product/app/api/auth/verify/route";
import * as route16 from "../product/app/api/carte/route";
import * as route17 from "../product/app/api/chat-attachment/route";
import * as route18 from "../product/app/api/gif/route";
import * as route19 from "../product/app/api/member-photo/route";
import * as route20 from "../product/app/api/moderation/route";
import * as route21 from "../product/app/api/portrait/route";
import * as route22 from "../product/app/api/pulse/route";
import * as route23 from "../product/app/api/search/route";
import * as route24 from "../product/app/api/voice-message/route";
import * as privateProfileAlbums from "../product/app/api/private-profile-albums/route";
export const handlers: Record<string, any> = {
"/api/private-profile-albums": privateProfileAlbums,
"/api/admin/advertisements/image": route0,
"/api/admin/advertisements": route1,
"/api/admin/settings": route2,
"/api/admin/users": route3,
"/api/advertisements/image": route4,
"/api/ai/describe-chill": route5,
"/api/ai/suggest-tags": route6,
"/api/album": route7,
"/api/album-photo": route8,
"/api/auth/forgot": route9,
"/api/auth/login": route10,
"/api/auth/logout": route11,
"/api/auth/register": route12,
"/api/auth/reset": route13,
"/api/auth/verify/request": route14,
"/api/auth/verify": route15,
"/api/carte": route16,
"/api/chat-attachment": route17,
"/api/gif": route18,
"/api/member-photo": route19,
"/api/moderation": route20,
"/api/portrait": route21,
"/api/pulse": route22,
"/api/search": route23,
"/api/voice-message": route24,
};
