import React, { useState, useMemo, useRef, useEffect } from "react";

const STATUS_CLASS_MAP = {
  DELIVERED: "status-completed",
  COMPLETED: "status-completed",
  DISPATCHED: "status-transit",
  "IN TRANSIT": "status-transit",
  PENDING: "status-pending",
  "PENDING DISPATCH": "status-pending",
  "QUEUED (AWAITING FLEET)": "status-pending",
  CANCELLED: "status-cancelled",
};

function formatMessageTime(value) {
  if (!value) return "";
  return new Date(value).toLocaleString("en-PH", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function AdminChatSupport({
  threads = [],
  bookings = [],
  activeThreadId,
  onSelectThread,
  onSendAdminMessage,
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [inquiryFilter, setInquiryFilter] = useState("All");
  const [draft, setDraft] = useState("");
  const [sendError, setSendError] = useState("");
  const [localActiveThreadId, setLocalActiveThreadId] = useState(null);
  const messagesEndRef = useRef(null);

  const threadDetails = useMemo(
    () =>
      threads.map((thread) => {
        const orderId = thread.orderId || thread.id;
        const order = bookings.find((booking) => booking.id === orderId);
        const messages = Array.isArray(thread.messages) ? thread.messages : [];
        const lastMessage = messages[messages.length - 1];
        return {
          ...thread,
          id: thread.id || orderId,
          orderId,
          order,
          messages,
          title: order
            ? `${order.materialName} · ${order.volumeCubic} m³`
            : "Order inquiry",
          preview: lastMessage?.text || "No messages yet",
          status: order?.status || "Order inquiry",
          timeAgo: formatMessageTime(lastMessage?.createdAt),
        };
      }),
    [threads, bookings]
  );

  const filteredThreads = useMemo(() => {
    return threadDetails.filter((thread) => {
      const lastMsg = thread.messages[thread.messages.length - 1];
      const isUnread = lastMsg?.sender === "client";
      const isPendingApproval = thread.status.toLowerCase().includes("pending");
      if (inquiryFilter === "Unread" && !isUnread) return false;
      if (inquiryFilter === "Pending Approval" && !isPendingApproval) return false;

      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;

      return (
        thread.id.toLowerCase().includes(q) ||
        thread.companyName?.toLowerCase().includes(q) ||
        thread.title.toLowerCase().includes(q) ||
        thread.preview.toLowerCase().includes(q)
      );
    });
  }, [threadDetails, inquiryFilter, searchQuery]);

  const selectedThreadId = activeThreadId || localActiveThreadId;
  const currentThread =
    filteredThreads.find((t) => t.id === selectedThreadId) ||
    threadDetails.find((t) => t.id === selectedThreadId) ||
    filteredThreads[0] ||
    threadDetails[0];

  const linkedBooking = useMemo(() => {
    if (!currentThread) return null;
    return currentThread.order || null;
  }, [bookings, currentThread]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [currentThread?.messages?.length, currentThread?.id]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || !currentThread || !onSendAdminMessage) return;
    try {
      onSendAdminMessage(currentThread.orderId, trimmed);
      setDraft("");
      setSendError("");
    } catch (error) {
      setSendError(error.message || "Unable to send your reply.");
    }
  };

  return (
    <div className="chat-page">
      <div className="chat-workspace">
        {/* Left Panel: Client Inquiries */}
        <aside className="threads-sidebar">
          <div className="sidebar-header">
            <h2 className="sidebar-title">Client Inquiries</h2>
          </div>

          <div className="admin-chat-filters">
            <input
              type="text"
              className="input admin-chat-search"
              placeholder="Search booking ID or inquiry..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />

            <div className="admin-inquiry-tabs">
              {["All", "Unread", "Pending Approval"].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  className={`admin-inquiry-tab ${
                    inquiryFilter === tab ? "active" : ""
                  }`}
                  onClick={() => setInquiryFilter(tab)}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <div className="threads-list">
            {filteredThreads.length === 0 ? (
              <div className="empty-state">No client inquiries yet.</div>
            ) : filteredThreads.map((thread) => {
              const isSelected = thread.id === currentThread?.id;
              return (
                <button
                  key={thread.id}
                  type="button"
                  className={`thread-card ${isSelected ? "selected" : ""}`}
                  onClick={() => {
                    setLocalActiveThreadId(thread.id);
                    setSendError("");
                    onSelectThread?.(thread.id);
                  }}
                >
                  <div className="thread-card-top">
                    <div className="thread-id-group">
                      <span className="thread-bk-id">{thread.orderId}</span>
                      <span
                        className={`status-pill mini ${
                          STATUS_CLASS_MAP[thread.status.toUpperCase()] || ""
                        }`}
                      >
                        {thread.status}
                      </span>
                    </div>
                    <span className="thread-time">{thread.timeAgo}</span>
                  </div>

                  <div className="thread-card-title">{thread.title}</div>
                  <div className="thread-card-preview">{thread.preview}</div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Right Panel: Active Client Conversation */}
        {currentThread ? (
          <section className="chat-main">
            <div className="admin-thread-topbar">
              <div className="admin-thread-client">
                <div className="dispatch-avatar">
                  {(currentThread.contactPerson || currentThread.companyName || "CL")
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((part) => part[0])
                    .join("")
                    .toUpperCase()}
                </div>
                <div>
                  <div className="admin-thread-client-row">
                    <span className="admin-client-name">
                      {currentThread.companyName || currentThread.contactPerson || "Client"}
                    </span>
                    <span className="chat-header-id">{currentThread.orderId}</span>
                    <span
                      className={`status-pill mini ${
                        STATUS_CLASS_MAP[currentThread.status.toUpperCase()] || ""
                      }`}
                    >
                      {currentThread.status}
                    </span>
                  </div>
                  <p className="chat-header-sub">
                    {currentThread.title}
                    {currentThread.contactPerson
                      ? ` · Contact: ${currentThread.contactPerson}`
                      : ""}
                  </p>
                </div>
              </div>

              {linkedBooking && (
                <div className="admin-booking-meta">
                  <span>
                    <strong>Date:</strong>{" "}
                    {linkedBooking.createdAt || linkedBooking.date || "—"}
                  </span>
                  <span>
                    <strong>Cost:</strong>{" "}
                    {linkedBooking.totalCost != null
                      ? `₱${Number(linkedBooking.totalCost).toLocaleString("en-PH")}`
                      : linkedBooking.cost || "—"}
                  </span>
                </div>
              )}
            </div>

            <div className="chat-messages-area">
              <div className="date-pill-row">
                <span className="date-divider-pill">
                  {currentThread.messages[0]?.createdAt
                    ? new Date(currentThread.messages[0].createdAt).toLocaleDateString(
                        "en-PH",
                        { year: "numeric", month: "long", day: "numeric" }
                      )
                    : "Conversation"}
                </span>
              </div>

              {currentThread.messages.map((msg) =>
                msg.sender === "client" ? (
                  <div key={msg.id} className="msg-row incoming">
                    <div className="dispatch-avatar" title={currentThread.companyName}>
                      {(currentThread.contactPerson || currentThread.companyName || "CL")
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((part) => part[0])
                        .join("")
                        .toUpperCase()}
                    </div>
                    <div className="msg-content">
                      <div className="msg-bubble dispatch-bubble">{msg.text}</div>
                      <span className="message-time">
                        {formatMessageTime(msg.createdAt)}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div key={msg.id} className="msg-row outgoing">
                    <div className="msg-content">
                      <div className="msg-bubble client-bubble">{msg.text}</div>
                      <span className="message-time">
                        {formatMessageTime(msg.createdAt)}
                      </span>
                    </div>
                  </div>
                )
              )}
              <div ref={messagesEndRef} />
            </div>

            {sendError && (
              <div className="chat-send-error" role="alert">
                {sendError}
              </div>
            )}
            <form className="chat-composer-bar" onSubmit={handleSubmit}>
              <input
                type="text"
                className="input composer-input"
                placeholder={`Reply regarding ${currentThread.orderId}...`}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={2000}
              />
              <button
                type="submit"
                className="btn btn-primary composer-send-btn"
                aria-label="Send reply to client"
                disabled={!draft.trim()}
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <line x1="22" y1="2" x2="11" y2="13" />
                  <polygon points="22 2 15 22 11 13 2 9 22 2" />
                </svg>
              </button>
            </form>
          </section>
        ) : (
          <section className="chat-main">
            <div className="empty-state">Select a client inquiry to view the conversation.</div>
          </section>
        )}
      </div>
    </div>
  );
}