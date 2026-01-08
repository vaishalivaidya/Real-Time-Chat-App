import { Hono } from "npm:hono";
import { cors } from "npm:hono/cors";
import { logger } from "npm:hono/logger";
import * as kv from "./kv_store.tsx";
import { createClient } from "jsr:@supabase/supabase-js@2";

const app = new Hono();

// Create Supabase client
const supabase = createClient(
  Deno.env.get('SUPABASE_URL') || '',
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '',
);

// Enable logger
app.use('*', logger(console.log));

// Enable CORS for all routes and methods
app.use(
  "/*",
  cors({
    origin: "*",
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    exposeHeaders: ["Content-Length"],
    maxAge: 600,
  }),
);

// Health check endpoint
app.get("/make-server-80f2cc4b/health", (c) => {
  return c.json({ status: "ok" });
});

// ============ AUTH ROUTES ============

// Sign up
app.post("/make-server-80f2cc4b/signup", async (c) => {
  try {
    const { email, password, name } = await c.req.json();
    
    const { data, error } = await supabase.auth.admin.createUser({
      email,
      password,
      user_metadata: { name },
      // Automatically confirm the user's email since an email server hasn't been configured.
      email_confirm: true
    });
    
    if (error) {
      console.log(`Signup error: ${error.message}`);
      return c.json({ error: error.message }, 400);
    }
    
    // Store user data in KV
    await kv.set(`user:${data.user.id}`, {
      id: data.user.id,
      email,
      name,
      status: 'offline',
      createdAt: new Date().toISOString()
    });
    
    return c.json({ user: data.user });
  } catch (err) {
    console.log(`Signup error: ${err.message}`);
    return c.json({ error: 'Failed to create user' }, 500);
  }
});

// ============ USER ROUTES ============

// Get current user profile
app.get("/make-server-80f2cc4b/user/profile", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    const { data: { user }, error } = await supabase.auth.getUser(accessToken);
    
    if (error || !user) {
      return c.json({ error: 'Unauthorized' }, 401);
    }
    
    const userData = await kv.get(`user:${user.id}`);
    return c.json({ user: userData });
  } catch (err) {
    console.log(`Get profile error: ${err.message}`);
    return c.json({ error: 'Failed to get user profile' }, 500);
  }
});

// Update user status (online/offline)
app.post("/make-server-80f2cc4b/user/status", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    const { data: { user }, error } = await supabase.auth.getUser(accessToken);
    
    if (error || !user) {
      return c.json({ error: 'Unauthorized' }, 401);
    }
    
    const { status } = await c.req.json();
    const userData = await kv.get(`user:${user.id}`);
    
    if (userData) {
      userData.status = status;
      await kv.set(`user:${user.id}`, userData);
    }
    
    return c.json({ success: true });
  } catch (err) {
    console.log(`Update status error: ${err.message}`);
    return c.json({ error: 'Failed to update status' }, 500);
  }
});

// Get all users
app.get("/make-server-80f2cc4b/users", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    const { data: { user }, error } = await supabase.auth.getUser(accessToken);
    
    if (error || !user) {
      return c.json({ error: 'Unauthorized' }, 401);
    }
    
    const allUsers = await kv.getByPrefix('user:');
    const users = allUsers.filter((u: any) => u.id !== user.id);
    
    return c.json({ users });
  } catch (err) {
    console.log(`Get users error: ${err.message}`);
    return c.json({ error: 'Failed to get users' }, 500);
  }
});

// ============ CHAT ROUTES ============

// Create or get existing chat
app.post("/make-server-80f2cc4b/chats", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    const { data: { user }, error } = await supabase.auth.getUser(accessToken);
    
    if (error || !user) {
      return c.json({ error: 'Unauthorized' }, 401);
    }
    
    const { otherUserId, isGroupChat = false } = await c.req.json();
    
    // Check if chat already exists (for 1-on-1 chats)
    if (!isGroupChat) {
      const allChats = await kv.getByPrefix('chat:');
      const existingChat = allChats.find((chat: any) => 
        !chat.isGroupChat && 
        chat.participants.includes(user.id) && 
        chat.participants.includes(otherUserId)
      );
      
      if (existingChat) {
        return c.json({ chat: existingChat });
      }
    }
    
    // Create new chat
    const chatId = crypto.randomUUID();
    const chat = {
      id: chatId,
      isGroupChat,
      participants: isGroupChat ? otherUserId : [user.id, otherUserId],
      lastMessage: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    
    await kv.set(`chat:${chatId}`, chat);
    return c.json({ chat });
  } catch (err) {
    console.log(`Create chat error: ${err.message}`);
    return c.json({ error: 'Failed to create chat' }, 500);
  }
});

// Get user's chats
app.get("/make-server-80f2cc4b/chats", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    const { data: { user }, error } = await supabase.auth.getUser(accessToken);
    
    if (error || !user) {
      return c.json({ error: 'Unauthorized' }, 401);
    }
    
    const allChats = await kv.getByPrefix('chat:');
    const userChats = allChats.filter((chat: any) => 
      chat.participants.includes(user.id)
    );
    
    // Get participant details for each chat
    const chatsWithDetails = await Promise.all(
      userChats.map(async (chat: any) => {
        const otherParticipantIds = chat.participants.filter((id: string) => id !== user.id);
        const participants = await Promise.all(
          otherParticipantIds.map((id: string) => kv.get(`user:${id}`))
        );
        
        return {
          ...chat,
          participantsData: participants.filter(Boolean)
        };
      })
    );
    
    // Sort by last message time
    chatsWithDetails.sort((a, b) => 
      new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
    
    return c.json({ chats: chatsWithDetails });
  } catch (err) {
    console.log(`Get chats error: ${err.message}`);
    return c.json({ error: 'Failed to get chats' }, 500);
  }
});

// ============ MESSAGE ROUTES ============

// Send message
app.post("/make-server-80f2cc4b/messages", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    const { data: { user }, error } = await supabase.auth.getUser(accessToken);
    
    if (error || !user) {
      return c.json({ error: 'Unauthorized' }, 401);
    }
    
    const { chatId, content } = await c.req.json();
    
    const messageId = crypto.randomUUID();
    const message = {
      id: messageId,
      senderId: user.id,
      chatId,
      content,
      createdAt: new Date().toISOString(),
      readStatus: false
    };
    
    await kv.set(`message:${chatId}:${messageId}`, message);
    
    // Update chat's last message
    const chat = await kv.get(`chat:${chatId}`);
    if (chat) {
      chat.lastMessage = message;
      chat.updatedAt = new Date().toISOString();
      await kv.set(`chat:${chatId}`, chat);
    }
    
    return c.json({ message });
  } catch (err) {
    console.log(`Send message error: ${err.message}`);
    return c.json({ error: 'Failed to send message' }, 500);
  }
});

// Get messages for a chat
app.get("/make-server-80f2cc4b/messages/:chatId", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    const { data: { user }, error } = await supabase.auth.getUser(accessToken);
    
    if (error || !user) {
      return c.json({ error: 'Unauthorized' }, 401);
    }
    
    const chatId = c.req.param('chatId');
    const messages = await kv.getByPrefix(`message:${chatId}:`);
    
    // Sort by creation time
    messages.sort((a: any, b: any) => 
      new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
    
    return c.json({ messages });
  } catch (err) {
    console.log(`Get messages error: ${err.message}`);
    return c.json({ error: 'Failed to get messages' }, 500);
  }
});

// ============ AI SUGGESTION ROUTE ============

app.post("/make-server-80f2cc4b/ai/suggest", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    const { data: { user }, error } = await supabase.auth.getUser(accessToken);
    
    if (error || !user) {
      return c.json({ error: 'Unauthorized' }, 401);
    }
    
    const { messages, currentInput } = await c.req.json();
    
    // Generate simple context-aware suggestions
    // In a real app, you would call OpenAI API here with an API key from environment
    const suggestions = generateSuggestions(messages, currentInput);
    
    return c.json({ suggestions });
  } catch (err) {
    console.log(`AI suggest error: ${err.message}`);
    return c.json({ error: 'Failed to generate suggestions' }, 500);
  }
});

// Simple suggestion generator (placeholder for actual AI)
function generateSuggestions(messages: any[], currentInput: string) {
  const suggestions = [];
  
  if (!messages || messages.length === 0) {
    return [
      "Hi! How are you?",
      "Hello! Nice to meet you.",
      "Hey there! What's up?"
    ];
  }
  
  const lastMessage = messages[messages.length - 1];
  const lastContent = lastMessage?.content?.toLowerCase() || '';
  
  // Context-aware suggestions based on last message
  if (lastContent.includes('how are you') || lastContent.includes('how r u')) {
    suggestions.push("I'm doing great, thanks for asking!", "Pretty good! How about you?", "All good here, thanks!");
  } else if (lastContent.includes('hello') || lastContent.includes('hi') || lastContent.includes('hey')) {
    suggestions.push("Hello! How can I help you?", "Hi there! Great to hear from you.", "Hey! What's new?");
  } else if (lastContent.includes('?')) {
    suggestions.push("That's a great question!", "Let me think about that...", "Interesting point!");
  } else if (lastContent.includes('thank')) {
    suggestions.push("You're welcome!", "No problem at all!", "Happy to help!");
  } else {
    suggestions.push("That sounds interesting!", "Tell me more about that.", "I agree with you.");
  }
  
  // Add input-based suggestions if there's current input
  if (currentInput && currentInput.length > 0) {
    if (currentInput.toLowerCase().startsWith('i')) {
      suggestions.push("I think that's a great idea!");
    }
    if (currentInput.toLowerCase().startsWith('wh')) {
      suggestions.push("What do you think about that?");
    }
  }
  
  return suggestions.slice(0, 3);
}

// Set typing indicator
app.post("/make-server-80f2cc4b/typing", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    const { data: { user }, error } = await supabase.auth.getUser(accessToken);
    
    if (error || !user) {
      return c.json({ error: 'Unauthorized' }, 401);
    }
    
    const { chatId, isTyping } = await c.req.json();
    
    await kv.set(`typing:${chatId}:${user.id}`, {
      userId: user.id,
      chatId,
      isTyping,
      timestamp: new Date().toISOString()
    });
    
    return c.json({ success: true });
  } catch (err) {
    console.log(`Set typing error: ${err.message}`);
    return c.json({ error: 'Failed to set typing indicator' }, 500);
  }
});

Deno.serve(app.fetch);