ALTER TABLE design_projects
  ADD COLUMN IF NOT EXISTS ui_style text NOT NULL DEFAULT 'minimalism';
