import { useState, useEffect, useCallback } from 'react';
import { createClient } from '@supabase/supabase-js';
import { projectId, publicAnonKey } from '/utils/supabase/info';
import { AuthScreen } from './components/AuthScreen';
import { ChatSidebar } from './components/ChatSidebar';
import { ChatWindow } from './components/ChatWindow';
import { Loader2, MessageSquare } from 'lucide-react';
import { toast, Toaster } from 'sonner';

const supabase = createClient(
  `https://${projectId}.supabase.co`,
  publicAnonKey
);

const SERVER_URL = `https://${projectId}.supabase.co/functions/v1/make-server-80f2cc4b`;

interface User {
  id: string;
  name: string;
  email: string;
  status: 'online' | 'offline';
}

interface Chat {
  id: string;
  participantsData: User[];
  lastMessage: {
    content: string;
    createdAt: string;
  } | null;
  updatedAt: string;
}

interface Message {
  id: string;
  senderId: string;
  chatId: string;
  content: string;
  createdAt: string;
  readStatus: boolean;
}

export default function App() {
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [chats, setChats] = useState<Chat[]>([]);
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [showUserList, setShowUserList] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Initialize auth state
  useEffect(() => {
    const initAuth = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.access_token) {
        setAccessToken(session.access_token);
        await loadUserProfile(session.access_token);
      }
      setLoading(false);
    };
    initAuth();
  }, []);

  // Real-time message updates
  useEffect(() => {
    if (!selectedChatId || !accessToken) return;

    const channel = supabase
      .channel(`chat:${selectedChatId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'kv_store_80f2cc4b',
          filter: `key=like.message:${selectedChatId}:%`
        },
        (payload) => {
          // Refresh messages when new message arrives
          loadMessages(selectedChatId);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [selectedChatId, accessToken]);

  // Poll for updates (chats list, typing indicators)
  useEffect(() => {
    if (!accessToken) return;

    const interval = setInterval(() => {
      loadChats();
      if (selectedChatId) {
        loadMessages(selectedChatId);
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [accessToken, selectedChatId]);

  const loadUserProfile = async (token: string) => {
    try {
      const res = await fetch(`${SERVER_URL}/user/profile`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (!res.ok) throw new Error('Failed to load profile');

      const data = await res.json();
      setCurrentUser(data.user);

      // Update status to online
      await fetch(`${SERVER_URL}/user/status`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ status: 'online' }),
      });

      // Load initial data
      await loadUsers(token);
      await loadChats();
    } catch (err: any) {
      console.error('Load profile error:', err);
      toast.error('Failed to load profile');
    }
  };

  const loadUsers = async (token: string = accessToken!) => {
    try {
      const res = await fetch(`${SERVER_URL}/users`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (!res.ok) throw new Error('Failed to load users');

      const data = await res.json();
      setUsers(data.users);
    } catch (err: any) {
      console.error('Load users error:', err);
    }
  };

  const loadChats = async () => {
    if (!accessToken) return;

    try {
      const res = await fetch(`${SERVER_URL}/chats`, {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
        },
      });

      if (!res.ok) throw new Error('Failed to load chats');

      const data = await res.json();
      setChats(data.chats);
    } catch (err: any) {
      console.error('Load chats error:', err);
    }
  };

  const loadMessages = async (chatId: string) => {
    if (!accessToken) return;

    try {
      const res = await fetch(`${SERVER_URL}/messages/${chatId}`, {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
        },
      });

      if (!res.ok) throw new Error('Failed to load messages');

      const data = await res.json();
      setMessages(data.messages);
    } catch (err: any) {
      console.error('Load messages error:', err);
    }
  };

  const handleLogin = async (email: string, password: string) => {
    try {
      setError(null);
      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (authError) throw authError;

      if (data.session?.access_token) {
        setAccessToken(data.session.access_token);
        await loadUserProfile(data.session.access_token);
        toast.success('Welcome back!');
      }
    } catch (err: any) {
      console.error('Login error:', err);
      setError(err.message || 'Failed to login');
      toast.error(err.message || 'Failed to login');
    }
  };

  const handleSignup = async (email: string, password: string, name: string) => {
    try {
      setError(null);
      const res = await fetch(`${SERVER_URL}/signup`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password, name }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to create account');
      }

      // Auto-login after signup
      await handleLogin(email, password);
      toast.success('Account created successfully!');
    } catch (err: any) {
      console.error('Signup error:', err);
      setError(err.message);
      toast.error(err.message);
    }
  };

  const handleLogout = async () => {
    if (accessToken && currentUser) {
      // Update status to offline
      await fetch(`${SERVER_URL}/user/status`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ status: 'offline' }),
      });
    }

    await supabase.auth.signOut();
    setAccessToken(null);
    setCurrentUser(null);
    setChats([]);
    setMessages([]);
    setSelectedChatId(null);
    toast.info('Logged out successfully');
  };

  const handleCreateChat = async (otherUserId: string) => {
    if (!accessToken) return;

    try {
      const res = await fetch(`${SERVER_URL}/chats`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ otherUserId }),
      });

      if (!res.ok) throw new Error('Failed to create chat');

      const data = await res.json();
      setSelectedChatId(data.chat.id);
      setShowUserList(false);
      await loadChats();
      await loadMessages(data.chat.id);
      toast.success('Chat created!');
    } catch (err: any) {
      console.error('Create chat error:', err);
      toast.error('Failed to create chat');
    }
  };

  const handleSelectChat = (chatId: string) => {
    setSelectedChatId(chatId);
    loadMessages(chatId);
  };

  const handleSendMessage = async (content: string) => {
    if (!accessToken || !selectedChatId) return;

    try {
      const res = await fetch(`${SERVER_URL}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ chatId: selectedChatId, content }),
      });

      if (!res.ok) throw new Error('Failed to send message');

      const data = await res.json();
      setMessages(prev => [...prev, data.message]);
      await loadChats(); // Update last message
    } catch (err: any) {
      console.error('Send message error:', err);
      toast.error('Failed to send message');
    }
  };

  const handleTyping = async (isTyping: boolean) => {
    if (!accessToken || !selectedChatId) return;

    try {
      await fetch(`${SERVER_URL}/typing`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ chatId: selectedChatId, isTyping }),
      });
    } catch (err: any) {
      console.error('Typing indicator error:', err);
    }
  };

  const handleRequestSuggestions = async (currentInput: string) => {
    if (!accessToken) return;

    try {
      const res = await fetch(`${SERVER_URL}/ai/suggest`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          messages: messages.slice(-5), // Last 5 messages for context
          currentInput,
        }),
      });

      if (!res.ok) throw new Error('Failed to get suggestions');

      const data = await res.json();
      setSuggestions(data.suggestions);
    } catch (err: any) {
      console.error('AI suggestions error:', err);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <Loader2 className="h-8 w-8 text-blue-500 animate-spin" />
      </div>
    );
  }

  if (!accessToken || !currentUser) {
    return (
      <>
        <AuthScreen
          onLogin={handleLogin}
          onSignup={handleSignup}
          error={error}
        />
        <Toaster position="top-right" theme="dark" />
      </>
    );
  }

  const selectedChat = chats.find(c => c.id === selectedChatId);
  const otherUser = selectedChat?.participantsData[0];

  return (
    <div className="h-screen flex bg-slate-950">
      <ChatSidebar
        currentUser={currentUser}
        chats={chats}
        users={users}
        selectedChatId={selectedChatId}
        showUserList={showUserList}
        onSelectChat={handleSelectChat}
        onCreateChat={handleCreateChat}
        onToggleUserList={() => setShowUserList(!showUserList)}
        onLogout={handleLogout}
      />

      {selectedChatId && otherUser ? (
        <ChatWindow
          currentUser={currentUser}
          otherUser={otherUser}
          messages={messages}
          isTyping={isTyping}
          suggestions={suggestions}
          onSendMessage={handleSendMessage}
          onTyping={handleTyping}
          onRequestSuggestions={handleRequestSuggestions}
        />
      ) : (
        <div className="flex-1 flex items-center justify-center bg-slate-950">
          <div className="text-center text-slate-500">
            <MessageSquare className="h-16 w-16 mx-auto mb-4 opacity-50" />
            <h3 className="text-xl font-semibold mb-2">No Chat Selected</h3>
            <p className="text-sm">
              Select a chat from the sidebar or start a new conversation
            </p>
          </div>
        </div>
      )}

      <Toaster position="top-right" theme="dark" />
    </div>
  );
}
