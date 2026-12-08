#!/bin/bash
# Usage: tests/e2e/run.sh [e2e|growth|analytics|admin|google|ai|cms]   (needs Postgres on :5433 with an empty `cognicsa_e2e` DB and `npm i -g playwright`)
# Builds the app against stand-in Google/OpenAI/Groq/Tavily servers (tests/e2e/mock.js) and drives it with Playwright + SQL assertions.
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"; cd "$HERE/../.."
. "$HERE/env.sh"
[ "${1:-}" = admin ] && unset GOOGLE_CLIENT_ID GOOGLE_CLIENT_SECRET
pkill -f "next start" || true; pkill -f next-server || true; pkill -f "tests/e2e/mock.js" || true; sleep 1
(nohup node "$HERE/mock.js" > /tmp/mock.log 2>&1 &)
psql -h localhost -p 5433 -U postgres -d cognicsa_e2e -q -c 'TRUNCATE "User","Session","AuditLog","Credential","Setting","AiUsage","Article","Keyword","ContentPlan","PageOverride","SeoProposal","LinkSuggestion","AuditRun","GscDaily","GscRow","Ga4Daily","Integration","Automation","Job","Notification","Report","SeoAction","SeoPlan","Experiment","OverrideRevision","Competitor","CompetitorPage","ArticleReview","Lead","Ga4Page","Ga4Dim","GscDim","LoginAttempt","UrlInspection","PageSpeedRun","AiCache","ProviderState","CmsPage","CmsRevision","CmsMedia","CmsEntry","CmsMenu","CmsMenuItem","CmsForm","CmsSubmission","CmsEvent" CASCADE'
npx prisma migrate deploy >/dev/null
npx next build >/tmp/build.log 2>&1 || { tail -30 /tmp/build.log; exit 1; }
(nohup npx next start -p 3100 > /tmp/start.log 2>&1 &); sleep 6
NODE_PATH=$(npm root -g) node "$HERE/${1:-e2e}.js"
