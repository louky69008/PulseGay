import assert from "node:assert/strict";
import { test } from "node:test";
import { activityPresence, publicActivityPresence, DEFAULT_DISCOVERY_OPTIONS, DiscoveryFilterError, filterDiscoveryMembers, readDiscoveryOptions } from "../src/product/lib/discovery-filters.ts";
import { subscriptionRights } from "../src/product/lib/subscriptions.ts";

const now = Date.parse("2026-11-29T12:00:00Z");
const iso = (minutes) => new Date(now - minutes * 60_000).toISOString();
const members = [
  { id:"a",pseudo:"Alpha",city:"Paris",age:25,online:true,recentlyActive:true,joined_at:iso(10) },
  { id:"b",pseudo:"Bravo",city:"Lyon",age:45,online:false,recentlyActive:true,joined_at:iso(50) },
  { id:"c",pseudo:"Charlie",city:"Paris",age:70,online:false,recentlyActive:false,joined_at:iso(2000) },
  { id:"d",pseudo:"Discret",city:"Paris",age:null,online:false,recentlyActive:false,joined_at:iso(5) },
];

test("filtres avancés : Gratuit bloqué, Essentiel/Libre débloqués, expiration retire le droit",()=>{
  assert.equal(subscriptionRights({subscription_tier:"free"}).advancedFilters,false);
  for(const tier of ["plus","gold"]) {
    assert.equal(subscriptionRights({subscription_tier:tier}).advancedFilters,true);
    assert.equal(subscriptionRights({subscription_tier:tier,subscription_until:"2000-01-01"}).advancedFilters,false);
  }
  assert.equal(subscriptionRights({role:"moderator"}).advancedFilters,false);
  assert.equal(subscriptionRights({role:"admin"}).advancedFilters,true);
});

test("requêtes : accès direct En ligne/Récents/Âge refusé pour Gratuit, même valeurs neutres",()=>{
  for(const value of ["filter=online","filter=recent","online=1","recent=1","ageMin=18","ageMax=120","age_min=18","age_max=120","filter=all&online=1"]) {
    assert.throws(()=>readDiscoveryOptions(new URLSearchParams(value),false),(error)=>error instanceof DiscoveryFilterError&&error.status===403);
  }
  assert.deepEqual(readDiscoveryOptions(new URLSearchParams(),false),DEFAULT_DISCOVERY_OPTIONS);
  assert.equal(readDiscoveryOptions(new URLSearchParams("filter=nearby"),false).filter,"nearby");
});

test("requêtes payantes : filtres et bornes validés sans injection",()=>{
  assert.equal(readDiscoveryOptions(new URLSearchParams("filter=recent&ageMin=25&ageMax=45"),true).ageMin,25);
  for(const value of ["filter=invalide","ageMin=17","ageMax=121","ageMin=60&ageMax=20","ageMin=abc","ageMax=","ageMin=18.5"]) {
    assert.throws(()=>readDiscoveryOptions(new URLSearchParams(value),true),(error)=>error.status===422);
  }
});

test("présence : activité de 15 min et 24 h, aucune présence privée ou future révélée",()=>{
  assert.deepEqual(activityPresence(iso(1),false,now),{online:true,recentlyActive:true});
  assert.deepEqual(activityPresence(iso(15),false,now),{online:false,recentlyActive:true});
  assert.deepEqual(activityPresence(iso(1440),false,now),{online:false,recentlyActive:false});
  for(const date of [null,"invalide",iso(-1)]) assert.deepEqual(activityPresence(date,false,now),{online:false,recentlyActive:false});
  assert.deepEqual(activityPresence(iso(1),true,now),{online:false,recentlyActive:false});
});

test("rétrogradation : ancien filtre et ancienne plage d’âge ignorés sans masquer des profils",()=>{
  const options={...DEFAULT_DISCOVERY_OPTIONS,filter:"online",ageMin:30,ageMax:40};
  assert.deepEqual(filterDiscoveryMembers(members,options,false,"Paris",now).map(m=>m.id),["a","b","c","d"]);
});

test("sélections payantes : en ligne, récent, âge et âge masqué respectés",()=>{
  const ids=(options)=>filterDiscoveryMembers(members,{...DEFAULT_DISCOVERY_OPTIONS,...options},true,"Paris",now).map(m=>m.id);
  assert.deepEqual(ids({filter:"online"}),["a"]);
  assert.deepEqual(ids({filter:"recent"}),["a","b"]);
  assert.deepEqual(ids({ageMin:30,ageMax:50}),["b","d"]);
  assert.deepEqual(ids({filter:"nearby"}),["a","c","d"]);
  assert.equal(filterDiscoveryMembers(members,DEFAULT_DISCOVERY_OPTIONS,true,"Paris",now).length,4);
});

test("présence publique : distingue hors ligne et présence masquée", () => {
  const now = Date.parse("2026-12-04T10:00:00Z");
  const active = new Date(now - 60_000).toISOString();
  const old = new Date(now - 2 * 24 * 60 * 60_000).toISOString();
  assert.deepEqual(publicActivityPresence(old, false, now), {
    online: false, recentlyActive: false, presenceVisible: true,
  });
  assert.deepEqual(publicActivityPresence(active, true, now), {
    online: false, recentlyActive: false, presenceVisible: false,
  });
});

test("Hors ligne : garde uniquement les présences publiques non récentes", () => {
  const options = { ...DEFAULT_DISCOVERY_OPTIONS, filter: "offline" };
  const visible = { ...members[2], presenceVisible: true };
  const hidden = { ...members[3], presenceVisible: false };
  const list = [members[0], members[1], visible, hidden, { ...members[2], id: "unknown" }];
  assert.deepEqual(filterDiscoveryMembers(list, options, true, "Paris", now).map(m => m.id), ["c"]);
  assert.equal(filterDiscoveryMembers(list, options, false, "Paris", now).length, list.length);
  assert.equal(readDiscoveryOptions(new URLSearchParams("filter=offline"), true).filter, "offline");
  assert.throws(() => readDiscoveryOptions(new URLSearchParams("filter=offline"), false), error => error instanceof DiscoveryFilterError && error.status === 403);
});

test("Découvrir : profils en ligne ou récents uniquement, suit leur changement d’état", () => {
  const options = { ...DEFAULT_DISCOVERY_OPTIONS, filter: "active" };
  const views = [
    members[0],
    members[1],
    { ...members[2], presenceVisible: true },
    { ...members[3], recentlyActive: true, presenceVisible: false },
  ];
  const ids = (list) => filterDiscoveryMembers(list, options, false, "Paris", now).map(m => m.id);
  assert.deepEqual(ids(views), ["a", "b"]);
  assert.deepEqual(ids(views.map(m => m.id === "b" ? { ...m, recentlyActive: false } : m)), ["a"]);
  assert.deepEqual(ids(views.map(m => m.id === "c" ? { ...m, online: true } : m)), ["a", "b", "c"]);
  assert.equal(readDiscoveryOptions(new URLSearchParams("filter=active"), false).filter, "active");
});
