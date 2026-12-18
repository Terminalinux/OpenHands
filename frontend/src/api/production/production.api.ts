import { openHands } from "../open-hands-axios";
import ConversationService from "../conversation-service/conversation-service.api";
import {
  ProductionCommand,
  ProductionSnapshot,
  RunOverview,
} from "./production.types";

const url = (id: string) =>
  `/api/conversations/${encodeURIComponent(id)}/production`;

export const productionService = {
  async overview(signal: AbortSignal) {
    return (await openHands.get<RunOverview[]>("/api/production", { signal }))
      .data;
  },
  async get(id: string, signal: AbortSignal) {
    const { data } = await openHands.get<ProductionSnapshot>(url(id), {
      headers: ConversationService.getConversationHeaders(),
      signal,
    });
    return data;
  },
  async importProject(
    id: string,
    revision: number,
    file: File,
    progress: (percent: number) => void,
  ) {
    const token = Array.from(crypto.getRandomValues(new Uint8Array(16)))
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");
    const chunk = 4 * 1024 * 1024;
    // The server commits each chunk at the expected offset before the next one.
    const send = async (offset: number): Promise<ProductionSnapshot> => {
      const end = Math.min(file.size, offset + chunk);
      const { data } = await openHands.post<ProductionSnapshot | null>(
        `${url(id)}/project`,
        file.slice(offset, end, "application/zip"),
        {
          headers: {
            ...ConversationService.getConversationHeaders(),
            "Content-Type": "application/zip",
          },
          params: { revision, token, offset, total: file.size },
        },
      );
      progress(Math.floor((end / file.size) * 100));
      if (end < file.size) return send(end);
      if (!data?.record.project) throw new Error("Incomplete project import");
      return data;
    };
    return send(0);
  },
  async update(id: string, revision: number, command: ProductionCommand) {
    return (
      await openHands.post<ProductionSnapshot>(
        url(id),
        { revision, ...command },
        { headers: ConversationService.getConversationHeaders() },
      )
    ).data;
  },
};
