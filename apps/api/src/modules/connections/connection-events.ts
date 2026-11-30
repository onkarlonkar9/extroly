export interface ConnectionAcceptedEvent {
  requestId: string;
  userAId: string;
  userBId: string;
  acceptedByUserId: string;
}

export interface ConnectionRequestedEvent {
  requestId: string;
  requesterUserId: string;
  recipientUserId: string;
}
