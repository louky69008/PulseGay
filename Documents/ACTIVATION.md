# Activation PulseGay

## Automatisé / déjà en code

- Migrations locales : `npm run db:migrate` (idempotent, jusqu’à `0030_stripe_checkouts`)
- Smoke HTTP : `npm run smoke` (serveur local requis)
- Vérif e-mail : `requireVerifiedEmail()` = true en prod sauf `PULSEGAY_REQUIRE_VERIFIED_EMAIL=false`
- Stripe Checkout + webhook : `/api/stripe/checkout`, `/api/stripe/webhook`
- Grille unique : `lib/pricing.ts` (Essentiel semaine 7,99 € · Libre 9,99 € …)
- Age-gate 18+, SEO, quotas, free style pompeurs

## À faire par Loïc (manuel)

### 1. Republier Sites (migrations hébergées)

1. `cd PulseGay && npm run build && npm run db:migrate` (local OK)
2. Publier / redeploy le site ChatGPT Sites (schéma drizzle côté hébergé)
3. Si D1 Cloudflare manuel : vrai `database_id` dans wrangler puis `npm run db:migrate:remote`

### 2. Brevo

1. Créer une clé API Brevo
2. Vérifier l’expéditeur / domaine
3. Coller dans les secrets hébergeur :
   - `BREVO_API_KEY=…` (placeholder dans `.dev.vars.example`)
   - `PULSEGAY_MAIL_FROM=noreply@domaine.fr`
   - `PULSEGAY_PUBLIC_URL=https://domaine.fr`
4. `PULSEGAY_REQUIRE_VERIFIED_EMAIL=true`
5. Tester inscription → mail reçu → lien OK

### 3. Stripe

1. Compte Stripe (dating peut être restreint — vérifier l’acceptation)
2. `STRIPE_SECRET_KEY=sk_test_…` puis `sk_live_…`
3. Webhook `https://DOMAINE/api/stripe/webhook` → event `checkout.session.completed`
4. `STRIPE_WEBHOOK_SECRET=whsec_…`
5. Tester un paiement test sur `/abonnement`

### 4. Secrets prod (générer — ne pas inventer)

| Variable | Comment |
| --- | --- |
| `PULSEGAY_SESSION_SECRET` | `openssl rand -hex 32` |
| `PULSEGAY_PUBLIC_URL` | URL réelle https |
| `PULSEGAY_OWNER_EMAIL` | ton e-mail admin |
| Brevo / Stripe | voir ci-dessus |

### 5. Légal

Une seule ligne dans `PulseGay/lib/legal.ts` :

```ts
editorAddress: "… ton adresse postale complète …",
```

### 6. Smoke téléphones (checklist)

Sur **iPhone Safari** et **Android Chrome** :

1. Age-gate → Accueil
2. Installer PWA
3. Inscription + confirm e-mail (si Brevo live)
4. Photo profil, like, chill / After, message
5. Carte (tuiles OSM)
6. `/abonnement` → checkout test (si Stripe test)

## Commandes

```bash
cd PulseGay
npm test
npm run build
npm run db:migrate
npm run start -- --port 8787
npm run smoke -- http://127.0.0.1:8787
```
