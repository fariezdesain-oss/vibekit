"use client";

import {
  ArrowUp,
  Box,
  Clock,
  FolderKanban,
  Globe,
  Layers,
  Pencil,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { TemplatePickerModal } from "@/components/templates/TemplatePickerModal";
import { TemplateSelectedCard } from "@/components/templates/TemplateSelectedCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { ProjectStage } from "@/core/state-machine";
import type { StarterTemplateItem } from "@/db/repositories/templates-repo";
import { reconcileProjectsOnRefresh } from "@/lib/live-sync";

export interface DashboardProjectItem {
  id: string;
  title: string;
  idea: string;
  language: string;
  stage: ProjectStage;
  templateSlug: string | null;
  updatedAt: string;
  taskProgress?: {
    done: number;
    total: number;
  };
}

const STAGE_LABEL: Record<ProjectStage, string> = {
  idea: "Ide",
  questions: "Pertanyaan",
  structure: "Struktur",
  prd: "PRD",
  tasks: "Task",
  implementation: "Implementasi",
  done: "Selesai",
};

export function IdeaHomeClient({
  initialProjects,
  templates,
}: {
  initialProjects: DashboardProjectItem[];
  templates: StarterTemplateItem[];
}) {
  const router = useRouter();
  const [prevInitialProjects, setPrevInitialProjects] =
    useState(initialProjects);
  const [projects, setProjects] = useState(initialProjects);
  if (initialProjects !== prevInitialProjects) {
    setPrevInitialProjects(initialProjects);
    setProjects(reconcileProjectsOnRefresh(projects, initialProjects));
  }
  const [idea, setIdea] = useState("");
  const [language, setLanguage] = useState<"id" | "en">("id");
  const [selectedTemplate, setSelectedTemplate] =
    useState<StarterTemplateItem | null>(null);
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");

  async function handleCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const trimmed = idea.trim();
    if (trimmed.length < 10) {
      setError("Ceritakan ide aplikasimu minimal 10 karakter.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/app/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idea: trimmed,
          language,
          ...(selectedTemplate ? { template_slug: selectedTemplate.slug } : {}),
        }),
      });

      const json = (await res.json()) as {
        project?: DashboardProjectItem;
        error?: { message: string };
      };

      if (!res.ok || !json.project) {
        setError(json.error?.message ?? "Gagal membuat project.");
        return;
      }

      router.push(`/app/p/${json.project.id}/questions`);
      router.refresh();
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRename(id: string) {
    const trimmed = editingTitle.trim();
    if (!trimmed) return;
    const res = await fetch(`/api/app/projects/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: trimmed }),
    });
    if (res.ok) {
      setProjects((prev) =>
        prev.map((p) => (p.id === id ? { ...p, title: trimmed } : p)),
      );
      setEditingId(null);
    }
  }

  async function handleDelete(id: string, title: string) {
    const confirmed = window.confirm(
      `Hapus project "${title}" beserta seluruh pertanyaan, struktur, PRD, dan task-nya?`,
    );
    if (!confirmed) return;

    const res = await fetch(`/api/app/projects/${id}`, { method: "DELETE" });
    if (res.ok) {
      setProjects((prev) => prev.filter((p) => p.id !== id));
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center px-4 py-12 sm:py-16">
      <div className="w-full max-w-2xl text-center">
        <div className="inline-flex items-center justify-center gap-3">
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">
            Mau bikin apa?
          </h1>
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-accent/40 bg-accent/15 text-accent">
            <Layers className="h-5 w-5" />
          </span>
        </div>
        <p className="mt-2.5 text-sm sm:text-base text-muted">
          Ubah ide kamu menjadi rencana yang bisa langsung dipahami AI agent
          pilihanmu lewat MCP.
        </p>

        <form onSubmit={handleCreate} className="mt-7 text-left">
          <div className="rounded-[12px] border border-border bg-surface p-3 shadow-lg focus-within:border-accent/60 transition-colors">
            <Textarea
              aria-label="Ide aplikasi"
              placeholder="Contoh: Aku mau bikin program kasir sederhana untuk warung kelontong..."
              value={idea}
              onChange={(e) => setIdea(e.target.value)}
              rows={4}
              maxLength={2000}
              className="border-0 bg-transparent px-1 py-1 text-base focus-visible:outline-none resize-none min-h-[110px]"
            />

            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 rounded-[10px] border border-border bg-surface-elevated px-2.5 py-1.5 text-xs text-foreground">
                  <Globe className="h-3.5 w-3.5 text-muted" />
                  <select
                    aria-label="Bahasa project"
                    value={language}
                    onChange={(e) =>
                      setLanguage(e.target.value === "en" ? "en" : "id")
                    }
                    className="bg-transparent text-xs focus:outline-none"
                  >
                    <option value="id" className="bg-surface text-foreground">
                      Bahasa Indonesia
                    </option>
                    <option value="en" className="bg-surface text-foreground">
                      English
                    </option>
                  </select>
                </label>

                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setShowTemplateModal(true)}
                  className="h-8 text-xs"
                >
                  <Box className="h-3.5 w-3.5 text-accent" />
                  {selectedTemplate ? selectedTemplate.name : "Template"}
                </Button>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-muted">
                  {idea.trim().length}/2000
                </span>
                <Button
                  type="submit"
                  size="icon"
                  disabled={submitting || idea.trim().length < 10}
                  aria-label="Buat project dari ide"
                  title="Mulai project"
                >
                  <ArrowUp className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>

          {selectedTemplate && (
            <TemplateSelectedCard
              template={selectedTemplate}
              onClear={() => setSelectedTemplate(null)}
            />
          )}

          {error && (
            <p role="alert" className="mt-2.5 text-sm text-danger">
              {error}
            </p>
          )}
        </form>
      </div>

      <section className="mt-12 w-full max-w-3xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="inline-flex items-center gap-2 text-sm font-medium text-muted">
            <Clock className="h-4 w-4" />
            Project Kamu ({projects.length})
          </h2>
          <Link
            href="/app/connect"
            className="text-xs font-medium text-accent hover:underline"
          >
            Atur koneksi MCP agent →
          </Link>
        </div>

        {projects.length === 0 ? (
          <EmptyState
            icon={FolderKanban}
            title="Belum ada project"
            description="Tulis idemu di atas atau mulai langsung dari AI agent via MCP."
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {projects.map((proj) => (
              <Card
                key={proj.id}
                className="flex flex-col justify-between gap-3 hover:border-accent/40 transition-colors"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    {editingId === proj.id ? (
                      <div className="flex flex-1 items-center gap-1.5">
                        <Input
                          value={editingTitle}
                          onChange={(e) => setEditingTitle(e.target.value)}
                          className="h-8 text-sm"
                          aria-label="Nama project baru"
                        />
                        <Button
                          size="sm"
                          onClick={() => handleRename(proj.id)}
                        >
                          Simpan
                        </Button>
                      </div>
                    ) : (
                      <Link
                        href={`/app/p/${proj.id}`}
                        className="font-semibold text-sm text-foreground hover:text-accent line-clamp-1"
                      >
                        {proj.title}
                      </Link>
                    )}

                    <Badge variant={proj.stage === "done" ? "success" : "accent"}>
                      {STAGE_LABEL[proj.stage] ?? proj.stage}
                    </Badge>
                  </div>

                  <p className="text-xs text-muted line-clamp-2">{proj.idea}</p>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
                    {proj.taskProgress && proj.taskProgress.total > 0 && (
                      <span className="font-mono text-foreground/90">
                        {proj.taskProgress.done}/{proj.taskProgress.total} task selesai
                      </span>
                    )}
                    <span>
                      Diubah{" "}
                      {new Date(proj.updatedAt).toLocaleDateString("id-ID", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-border/60 pt-2.5">
                  <Link
                    href={`/app/p/${proj.id}`}
                    className="text-xs font-medium text-accent hover:underline"
                  >
                    Buka project →
                  </Link>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      aria-label={`Ubah nama ${proj.title}`}
                      onClick={() => {
                        setEditingId(proj.id);
                        setEditingTitle(proj.title);
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-danger hover:text-danger"
                      aria-label={`Hapus ${proj.title}`}
                      onClick={() => handleDelete(proj.id, proj.title)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      {showTemplateModal && (
        <TemplatePickerModal
          templates={templates}
          selectedSlug={selectedTemplate?.slug ?? null}
          onSelect={(tpl) => setSelectedTemplate(tpl)}
          onClose={() => setShowTemplateModal(false)}
        />
      )}
    </div>
  );
}
