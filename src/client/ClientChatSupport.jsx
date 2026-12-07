import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Package, Send } from 'lucide-react';

function formatMessageTime(value) {
  if (!value) return '';
  return new Date(value).toLocaleString('en-PH', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function ClientChatSupport({
  clientUser,
  orders,
  threads,
  onSendMessage,
}) {
  const [selectedOrderId, setSelectedOrderId] = useState(orders[0]?.id || '');
  const [draft, setDraft] = useState('');
  const [sendError, setSendError] = useState('');
  const messagesEndRef = useRef(null);

  useEffect(() => {
    if (!orders.some((order) => order.id === selectedOrderId)) {
      setSelectedOrderId(orders[0]?.id || '');
    }
  }, [orders, selectedOrderId]);

  const selectedOrder = orders.find((order) => order.id === selectedOrderId) || null;
  const currentThread = useMemo(
    () =>
      threads.find(
        (thread) =>
          thread.orderId === selectedOrderId && thread.clientId === clientUser.id
      ),
    [threads, selectedOrderId, clientUser.id]
  );
  const messages = currentThread?.messages || [];

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, selectedOrderId]);

  const handleSubmit = (event) => {
    event.preventDefault();
    const message = draft.trim();
    if (!message || !selectedOrder) return;

    try {
      onSendMessage(selectedOrder.id, message);
      setDraft('');
      setSendError('');
    } catch (error) {
      setSendError(error.message || 'Unable to send your message.');
    }
  };

  return (
    <div className="chat-page">
      <div className="chat-workspace client-chat-workspace">
        <aside className="threads-sidebar">
          <div className="sidebar-header">
            <h2 className="sidebar-title">Your Orders</h2>
            <p className="chat-header-sub">Choose an order to contact support.</p>
          </div>
          <div className="threads-list">
            {orders.length === 0 ? (
              <div className="empty-state">Place an order to contact support.</div>
            ) : (
              orders.map((order) => {
                const thread = threads.find(
                  (item) =>
                    item.orderId === order.id && item.clientId === clientUser.id
                );
                const lastMessage = thread?.messages?.[thread.messages.length - 1];
                return (
                  <button
                    key={order.id}
                    type="button"
                    className={`thread-card ${
                      selectedOrderId === order.id ? 'selected' : ''
                    }`}
                    onClick={() => {
                      setSelectedOrderId(order.id);
                      setSendError('');
                    }}
                  >
                    <div className="thread-card-top">
                      <span className="thread-bk-id">{order.id}</span>
                      <span className="thread-time">{order.status}</span>
                    </div>
                    <div className="thread-card-title">
                      {order.materialName} · {order.volumeCubic} m³
                    </div>
                    <div className="thread-card-preview">
                      {lastMessage?.text || 'Start a conversation with support'}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {selectedOrder ? (
          <section className="chat-main">
            <div className="admin-thread-topbar">
              <div className="admin-thread-client">
                <div className="dispatch-avatar" aria-hidden="true">
                  <Package size={17} />
                </div>
                <div>
                  <div className="admin-thread-client-row">
                    <span className="admin-client-name">4HIM Support</span>
                    <span className="chat-header-id">{selectedOrder.id}</span>
                    <span className="status-pill">{selectedOrder.status}</span>
                  </div>
                  <p className="chat-header-sub">
                    {selectedOrder.materialName} · {selectedOrder.volumeCubic} m³ ·{' '}
                    {selectedOrder.deliverySite}
                  </p>
                </div>
              </div>
            </div>

            <div className="chat-messages-area" aria-live="polite">
              {messages.length === 0 ? (
                <div className="empty-state">
                  Send a message to ask the admin about this order.
                </div>
              ) : (
                messages.map((message) => (
                  <div
                    key={message.id}
                    className={`msg-row ${
                      message.sender === 'client' ? 'outgoing' : 'incoming'
                    }`}
                  >
                    {message.sender !== 'client' && (
                      <div className="dispatch-avatar" aria-hidden="true">
                        4H
                      </div>
                    )}
                    <div className="msg-content">
                      <div
                        className={`msg-bubble ${
                          message.sender === 'client'
                            ? 'client-bubble'
                            : 'dispatch-bubble'
                        }`}
                      >
                        {message.text}
                      </div>
                      <span className="message-time">
                        {formatMessageTime(message.createdAt)}
                      </span>
                    </div>
                  </div>
                ))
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
                placeholder={`Message support about ${selectedOrder.id}...`}
                aria-label={`Message support about order ${selectedOrder.id}`}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                maxLength={2000}
              />
              <button
                type="submit"
                className="btn btn-primary composer-send-btn"
                aria-label="Send message to support"
                disabled={!draft.trim()}
              >
                <Send size={17} />
              </button>
            </form>
          </section>
        ) : (
          <section className="chat-main">
            <div className="empty-state">
              Place an order first to start a conversation with support.
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
