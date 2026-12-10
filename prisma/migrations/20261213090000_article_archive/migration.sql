-- Blog posts can be archived (kept, hidden from the site) and restored.
ALTER TYPE "ArticleStatus" ADD VALUE IF NOT EXISTS 'ARCHIVED';
