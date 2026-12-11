import { createSignal, onMount, onCleanup } from 'solid-js';
import { communityService } from '@/services/community.service';
import { authStore } from '@/stores/auth.store';
import { toastService } from '@/services/toast.service';
import type { ChatMessage } from '@/types';

export function ChatPage() {
  const [messages, setMessages] = createSignal<ChatMessage[]>([]);
  const [sending, setSending] = createSignal(false);
  let messagesContainer: HTMLDivElement | undefined;
  let chatInput: HTMLInputElement | undefined;
  let refreshTimer: number | undefined;

  const loadMessages = async () => {
    try {
      setMessages(await communityService.getMessages());
      requestAnimationFrame(() => {
        if (messagesContainer) messagesContainer.scrollTop = messagesContainer.scrollHeight;
      });
    } catch (error) {
      console.error('Failed to load community messages:', error);
    }
  };

  onMount(() => {
    void loadMessages();
    refreshTimer = window.setInterval(() => { void loadMessages(); }, 15000);
  });

  onCleanup(() => {
    if (refreshTimer !== undefined) window.clearInterval(refreshTimer);
  });

  const sendMessage = async () => {
    const text = chatInput?.value.trim() || '';
    if (!text) return;
    if (!authStore.isLoggedIn()) {
      toastService.show('سجّل الدخول أولًا لإرسال رسالة');
      return;
    }
    setSending(true);
    try {
      await communityService.sendMessage(text);
      if (chatInput) chatInput.value = '';
      await loadMessages();
    } catch (error) {
      console.error('Failed to send community message:', error);
      toastService.show('تعذر إرسال الرسالة');
    } finally {
      setSending(false);
    }
  };

  const formatTime = (iso: string) => {
    try {
      return new Date(iso).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  };

  return (
    <div class="chatContainer">
      <div class="chatMessages" ref={messagesContainer} style={{ 'max-height': '320px' }} aria-live="polite">
        {messages().length === 0 ? (
          <div class="chatEmpty">لا توجد رسائل بعد. كن أول من يكتب!</div>
        ) : (
          messages().map((msg) => {
            const isMe = msg.senderId === authStore.userId();
            return (
              <div class={isMe ? 'chatMsg me' : 'chatMsg other'}>
                <div>{msg.text}</div>
                <div class="meta">
                  <span class="name">{isMe ? 'أنت' : msg.senderName || 'عضو'}</span>
                  <span>{formatTime(msg.time)}</span>
                </div>
              </div>
            );
          })
        )}
      </div>
      <div class="chatInputRow">
        <input
          type="text"
          ref={chatInput}
          maxlength="2000"
          placeholder="اكتب رسالتك..."
          onKeyDown={(event) => event.key === 'Enter' && void sendMessage()}
        />
        <button type="button" onClick={() => void sendMessage()} disabled={sending()}>{sending() ? 'جارٍ الإرسال…' : 'إرسال'}</button>
      </div>
    </div>
  );
}
