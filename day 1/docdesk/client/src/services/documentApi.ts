
import type {
  Document,
  CreateDocumentInput,
  UpdateDocumentInput,
  DocumentStatusType,
} from "../types/document";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  "http://localhost:5000/api";

interface ApiResponse<T> {
  success?: boolean;
  message?: string;
  data?: T;
}

export interface DocumentPagination {
  page: number;
  limit: number;
  totalDocuments: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface PaginatedDocuments {
  documents: Document[];
  pagination: DocumentPagination;
}

export interface GetDocumentsParams {
  search?: string;
  status?: DocumentStatusType;
  page?: number;
  limit?: number;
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

  const result: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const errorMessage =
      typeof result === "object" &&
        result !== null &&
        "message" in result &&
        typeof result.message === "string"
        ? result.message
        : `Request failed: ${response.status}`;

    throw new Error(errorMessage);
  }

  return result as T;
}

export const documentApi = {
  async getAll(
    params: GetDocumentsParams = {},
    signal?: AbortSignal
  ): Promise<PaginatedDocuments> {
    const queryParams = new URLSearchParams();

    if (params.search) {
      queryParams.set("search", params.search);
    }

    if (params.status) {
      queryParams.set("status", params.status);
    }

    if (params.page !== undefined) {
      queryParams.set("page", String(params.page));
    }

    if (params.limit !== undefined) {
      queryParams.set("limit", String(params.limit));
    }

    const queryString = queryParams.toString();
    const endpoint = queryString
      ? `/documents?${queryString}`
      : "/documents";

    const result = await request<
      ApiResponse<Document[]> & {
        pagination?: DocumentPagination;
      }
    >(endpoint, { signal });

    if (!result.data || !result.pagination) {
      throw new Error("Invalid documents response from server");
    }

    return {
      documents: result.data,
      pagination: result.pagination,
    };
  },

  async create(
    input: CreateDocumentInput
  ): Promise<Document> {
    const result = await request<ApiResponse<Document>>(
      "/documents",
      {
        method: "POST",
        body: JSON.stringify(input),
      }
    );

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
    const result = await request<ApiResponse<Document>>(
      `/documents/${id}`,
      {
        method: "PATCH",
        body: JSON.stringify(input),
      }
    );

    if (!result.data) {
      throw new Error(
        result.message || "Failed to update document"
      );
    }

    return result.data;
  },

  async process(id: string): Promise<Document> {
    const result = await request<ApiResponse<Document>>(
      `/documents/${id}/process`,
      {
        method: "POST",
      }
    );

    if (!result.data) {
      throw new Error(
        result.message || "Failed to start document processing"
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
