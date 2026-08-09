export type OperatorExceptionAction = Record<string, unknown>;

export interface OperatorExceptionTask {
  id: string;
  organizationId: string;
  buildingId: string | null;
  reservationId: string | null;
  targetType: string;
  targetId: string;
  exceptionType: string;
  severity: string;
  status: string;
  title: string;
  description: string | null;
  slaDueAt: string | null;
  automatedActions: readonly OperatorExceptionAction[];
  actionPayload: OperatorExceptionAction;
  resolvedAt: string | null;
  resolvedBy: string | null;
  resolutionNote: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ListOperatorExceptionsOptions {
  refresh?: boolean;
}

export interface OperatorExceptionAdapter {
  listOpen(
    workspaceSlug: string,
    options?: ListOperatorExceptionsOptions,
  ): Promise<readonly OperatorExceptionTask[]>;
  refresh(workspaceSlug: string): Promise<number>;
  resolve(
    workspaceSlug: string,
    exceptionId: string,
    resolutionNote?: string,
  ): Promise<OperatorExceptionTask>;
}
