export function listVibeKitPrompts() {
  return [
    {
      name: "mulai-project",
      description:
        "Menghasilkan instruksi pembuka agar agent memulai project baru di VibeKit.",
      arguments: [
        {
          name: "idea",
          description: "Ide aplikasi singkat yang ingin dibuat.",
          required: true,
        },
      ],
    },
  ];
}

export function getVibeKitPrompt(
  name: string,
  args?: Record<string, string>,
) {
  if (name !== "mulai-project") {
    throw new Error(`Prompt "${name}" tidak ditemukan.`);
  }

  const idea = (args?.idea ?? "").trim() || "<isi ide aplikasi Anda>";
  return {
    description: "Prompt pembuka untuk memulai project di VibeKit.",
    messages: [
      {
        role: "user" as const,
        content: {
          type: "text" as const,
          text: `Gunakan tool VibeKit untuk memulai project: ${idea}. Ikuti LANGKAH_BERIKUTNYA di setiap balasan tool.`,
        },
      },
    ],
  };
}

