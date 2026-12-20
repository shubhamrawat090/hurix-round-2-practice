import type {
  Document,
  CreateDocumentInput,
  UpdateDocumentInput,
} from "../types/document";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  "http://localhost:5000/api";

interface ApiResponse<T> {
  success?: boolean;
  message?: string;
  data?: T;
}

async function request<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  const result = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      result?.message || `Request failed: ${response.status}`
    );
  }

  return result as T;
}

export const documentApi = {
  async getAll(): Promise<Document[]> {
    const result = await request<
      Document[] | ApiResponse<Document[]>
    >("/documents");

    if (Array.isArray(result)) {
      return result;
    }

    return result.data ?? [];
  },

  async create(
    input: CreateDocumentInput
  ): Promise<Document> {
    const result = await request<
      ApiResponse<Document>
    >("/documents", {
      method: "POST",
      body: JSON.stringify(input),
    });

    if (!result.data) {
      throw new Error(
        result.message || "Failed to create document"
      );
    }

    return result.data;
  },

  async updateStatus(
    id: string,
    input: UpdateDocumentInput
  ): Promise<Document> {
    const result = await request<
      ApiResponse<Document>
    >(`/documents/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });

    if (!result.data) {
      throw new Error(
        result.message || "Failed to update document"
      );
    }

    return result.data;
  },

  async delete(id: string): Promise<void> {
    await request(`/documents/${id}`, {
      method: "DELETE",
    });
  },
};