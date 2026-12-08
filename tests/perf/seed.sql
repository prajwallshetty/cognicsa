-- Realistic admin-panel data volume for performance testing. Runs against a DISPOSABLE database only (cognicsa_perf).
-- Row counts model about a year of operation of a busy site.
\set ON_ERROR_STOP on
INSERT INTO "Keyword"(id, term, intent, cluster, status, "isSeed", score, volume, difficulty, "createdAt", source, priority, role, "researchedAt")
SELECT 'kw'||g,
  (ARRAY['ai','python','machine learning','generative ai','erp','crm','mobile app','web app','saas','chatbot','devops','cloud','data science','internship','training'])[1 + g % 15] || ' ' ||
  (ARRAY['course','training','company','services','development','tutorial','near me','cost','for beginners','certification','projects','jobs'])[1 + (g/15) % 12] || ' ' ||
  (ARRAY['bengaluru','india','online','karnataka','2026','for students','for engineers'])[1 + (g/180) % 7] || ' ' || g,
  (ARRAY['informational','commercial','transactional','navigational'])[1 + g % 4],
  'cluster ' || (g % 400),
  (ARRAY['NEW','NEW','NEW','TARGETED','IGNORED','ARCHIVED'])[1 + g % 6],
  g % 50 = 0, (g * 7 % 100)::float, (g * 13 % 5000), (g % 90), now() - (g % 365) * interval '1 day',
  (ARRAY['ai','gsc','strategy','seed'])[1 + g % 4], 1 + g % 5, CASE WHEN g % 10 = 0 THEN 'PRIMARY' ELSE 'SECONDARY' END, now() - (g % 200) * interval '1 day'
FROM generate_series(1, 30000) g;

-- 365 days x ~700 query/page rows
INSERT INTO "GscRow"(id, date, query, page, clicks, impressions, position)
SELECT 'gr'||d||'_'||q, current_date - d, 'search query number ' || (q % 2500), 'https://cognicsa.com/' || (ARRAY['academy','blog','services','technologies','contact','about'])[1 + q % 6] || '/p' || (q % 80),
  (random()*5)::int, 5 + (random()*200)::int, 1 + random()*40
FROM generate_series(0, 364) d, generate_series(1, 700) q
ON CONFLICT DO NOTHING;
INSERT INTO "GscDaily"(date, clicks, impressions, ctr, position) SELECT current_date - d, 50 + d % 40, 4000 + d * 3, 0.02, 12 FROM generate_series(0, 364) d ON CONFLICT DO NOTHING;
INSERT INTO "Ga4Daily"(date, sessions, users, "organicSessions", "keyEvents") SELECT current_date - d, 300 + d % 50, 250, 120, 9 FROM generate_series(0, 364) d ON CONFLICT DO NOTHING;

INSERT INTO "Job"(id, type, status, "runAt", attempts, "maxAttempts", log, "createdAt", "finishedAt", "startedAt")
SELECT 'job'||g, (ARRAY['gsc_sync','ga4_sync','site_crawl','keyword_maintenance','integration_health','quota_housekeeping','daily_report'])[1 + g % 7],
  (ARRAY['SUCCEEDED','SUCCEEDED','SUCCEEDED','SUCCEEDED','DEAD'])[1 + g % 5]::"JobStatus", now() - (g % 400) * interval '1 hour', 1, 3, repeat('[2026-01-01T00:00:00Z] Synced 28 days, 4000 rows' || E'\n', 12), now() - (g % 400) * interval '1 hour', now() - (g % 400) * interval '1 hour', now() - (g % 400) * interval '1 hour'
FROM generate_series(1, 25000) g;

INSERT INTO "AiUsage"(id, provider, model, purpose, "inputTokens", "outputTokens", "createdAt", module, "taskType", status, "latencyMs")
SELECT 'ai'||g, (ARRAY['groq','gemini','tavily'])[1 + g % 3], 'm', 'p', 800, 400, now() - (g % 40000) * interval '1 minute', (ARRAY['keywords','content','technical'])[1 + g % 3], 'keyword.classify', (ARRAY['OK','OK','OK','ERROR','CACHED'])[1 + g % 5], 300 + g % 900
FROM generate_series(1, 60000) g;

INSERT INTO "AuditLog"(id, action, entity, "createdAt") SELECT 'al'||g, 'keyword.update', 'Keyword', now() - (g % 100000) * interval '1 minute' FROM generate_series(1, 60000) g;

INSERT INTO "Article"(id, "courseSlug", slug, title, description, category, intro, sections, faqs, status, source, "readMinutes", "createdAt", "updatedAt", "publishedAt")
SELECT 'art'||g, 'python-course', 'article-'||g, 'Article title number '||g, 'A description of article number '||g||' with enough text to be realistic for a meta description.', 'artificial-intelligence', 'Intro text '||g,
  (SELECT jsonb_agg(jsonb_build_object('h','Section '||s,'body',jsonb_build_array(repeat('Lorem ipsum dolor sit amet, consectetur adipiscing elit. ', 40)))) FROM generate_series(1,6) s), '[]'::jsonb,
  (ARRAY['PUBLISHED','PUBLISHED','IN_REVIEW','DRAFT','REJECTED'])[1 + g % 5]::"ArticleStatus", (ARRAY['AI','MANUAL'])[1 + g % 2], 6, now() - (g % 300) * interval '1 day', now(), now() - (g % 300) * interval '1 day'
FROM generate_series(1, 600) g;

INSERT INTO "AuditRun"(id, "startedAt", "finishedAt", status, "baseUrl", "pagesCrawled", summary) SELECT 'run'||g, now() - g * interval '1 day', now() - g * interval '1 day', 'DONE', 'https://cognicsa.com', 120, '{}' FROM generate_series(1, 40) g;
INSERT INTO "AuditIssue"(id, "runId", code, severity, url, message, recommendation)
SELECT 'iss'||r||'_'||i, 'run'||r, 'CODE_'||(i % 30), (ARRAY['CRITICAL','HIGH','MEDIUM','LOW'])[1 + i % 4], 'https://cognicsa.com/p'||(i % 120), 'Issue message '||i, 'Fix it' FROM generate_series(1, 40) r, generate_series(1, 500) i;

INSERT INTO "ContentPlan"(id, topic, status, "createdAt") SELECT 'cp'||g, 'Planned topic number '||g, (ARRAY['PLANNED','DRAFTED','SKIPPED'])[1+g%3], now() - (g%200) * interval '1 day' FROM generate_series(1, 3000) g;
INSERT INTO "LinkSuggestion"(id, "fromPath", "toPath", anchor, status, "createdAt") SELECT 'ls'||g, '/blog/a'||(g%600), '/academy/p'||(g%40), 'anchor '||g, (ARRAY['PENDING','APPROVED','REJECTED','APPLIED'])[1+g%4]::"Decision", now() FROM generate_series(1, 4000) g;
INSERT INTO "SeoProposal"(id, path, field, proposed, origin, status, "createdAt") SELECT 'sp'||g, '/p'||(g%200), 'title', 'Proposed '||g, 'AUDIT', (ARRAY['PENDING','APPROVED','REJECTED','APPLIED'])[1+g%4]::"Decision", now() FROM generate_series(1, 1500) g;
INSERT INTO "Report"(id, kind, "periodFrom", "periodTo", data, "createdAt") SELECT 'rp'||g, (ARRAY['daily','weekly','monthly'])[1+g%3], now(), now(), (SELECT jsonb_build_object('sections', jsonb_agg(jsonb_build_object('title','S'||s,'lines',jsonb_build_array(repeat('x',200))))) FROM generate_series(1,30) s), now() - g * interval '1 day' FROM generate_series(1, 300) g;
INSERT INTO "Notification"(id, level, title, "createdAt") SELECT 'n'||g, 'info', 'Notification '||g, now() - g * interval '1 hour' FROM generate_series(1, 1500) g;
ANALYZE;
