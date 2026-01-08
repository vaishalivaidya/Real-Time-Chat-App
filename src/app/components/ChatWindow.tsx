import { useState, useEffect, useRef } from 'react';
import { Send, Sparkles, Loader2 } from 'lucide-react';
import { Button } from './ui/button';
import { Textarea } from './ui/textarea';
import { ScrollArea } from './ui/scroll-area';
import { Avatar, AvatarFallback } from './ui/avatar';
import { Badge } from './ui/badge';

interface Message {
  id: string;
  senderId: string;
  content: string;
  createdAt: string;
}

interface User {
  id: string;
  name: string;
  email: string;
  status: 'online' | 'offline';
}

interface ChatWindowProps {
  currentUser: User;
  otherUser: User;
  messages: Message[];
  isTyping: boolean;
  suggestions: string[];
  onSendMessage: (content: string) => void;
  onTyping: (isTyping: boolean) => void;
  onRequestSuggestions: (currentInput: string) => void;
}

export function ChatWindow({
  currentUser,
  otherUser,
  messages,
  isTyping,
  suggestions,
  onSendMessage,
  onTyping,
  onRequestSuggestions,
}: ChatWindowProps) {
  const [inputValue, setInputValue] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout>();

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    if (scrollRef.current) {
      scrollRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleInputChange = (value: string) => {
    setInputValue(value);

    // Clear previous timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    // Set typing to true
    onTyping(true);

    // Request suggestions if input length > 2
    if (value.length > 2) {
      onRequestSuggestions(value);
      setShowSuggestions(true);
    } else {
      setShowSuggestions(false);
    }

    // Set timeout to stop typing
    typingTimeoutRef.current = setTimeout(() => {
      onTyping(false);
    }, 1000);
  };

  const handleSend = () => {
    if (inputValue.trim()) {
      onSendMessage(inputValue.trim());
      setInputValue('');
      setShowSuggestions(false);
      onTyping(false);
    }
  };

  const handleSuggestionClick = (suggestion: string) => {
    setInputValue(suggestion);
    setShowSuggestions(false);
    // Auto-send or let user edit
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="flex-1 flex flex-col bg-slate-950">
      {/* Chat Header */}
      <div className="p-4 bg-slate-900 border-b border-slate-800 flex items-center gap-3">
        <div className="relative">
          <Avatar className="h-10 w-10 bg-slate-700">
            <AvatarFallback className="bg-slate-700 text-white">
              {getInitials(otherUser.name)}
            </AvatarFallback>
          </Avatar>
          {otherUser.status === 'online' && (
            <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 rounded-full border-2 border-slate-900" />
          )}
        </div>
        <div className="flex-1">
          <h3 className="font-semibold text-white">{otherUser.name}</h3>
          <p className="text-xs text-slate-400">
            {otherUser.status === 'online' ? 'Online' : 'Offline'}
          </p>
        </div>
        <Badge className="bg-blue-600/20 text-blue-400 border-blue-600/30">
          <Sparkles className="h-3 w-3 mr-1" />
          AI Enabled
        </Badge>
      </div>

      {/* Messages */}
      <ScrollArea className="flex-1 p-4">
        <div className="space-y-4">
          {messages.length === 0 ? (
            <div className="text-center py-12 text-slate-500">
              <p className="text-sm">No messages yet</p>
              <p className="text-xs mt-1">Start the conversation!</p>
            </div>
          ) : (
            messages.map((message) => {
              const isOwnMessage = message.senderId === currentUser.id;

              return (
                <div
                  key={message.id}
                  className={`flex gap-3 ${isOwnMessage ? 'flex-row-reverse' : ''}`}
                >
                  <Avatar className={`h-8 w-8 ${isOwnMessage ? 'bg-blue-600' : 'bg-slate-700'} flex-shrink-0`}>
                    <AvatarFallback className={`${isOwnMessage ? 'bg-blue-600' : 'bg-slate-700'} text-white text-xs`}>
                      {isOwnMessage
                        ? getInitials(currentUser.name)
                        : getInitials(otherUser.name)}
                    </AvatarFallback>
                  </Avatar>
                  <div
                    className={`flex flex-col max-w-xs lg:max-w-md ${isOwnMessage ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`rounded-2xl px-4 py-2 ${
                        isOwnMessage
                          ? 'bg-blue-600 text-white rounded-br-none'
                          : 'bg-slate-800 text-slate-100 rounded-bl-none'
                      }`}
                    >
                      <p className="text-sm whitespace-pre-wrap break-words">
                        {message.content}
                      </p>
                    </div>
                    <span className="text-xs text-slate-500 mt-1 px-2">
                      {formatTime(message.createdAt)}
                    </span>
                  </div>
                </div>
              );
            })
          )}

          {/* Typing Indicator */}
          {isTyping && (
            <div className="flex gap-3">
              <Avatar className="h-8 w-8 bg-slate-700 flex-shrink-0">
                <AvatarFallback className="bg-slate-700 text-white text-xs">
                  {getInitials(otherUser.name)}
                </AvatarFallback>
              </Avatar>
              <div className="bg-slate-800 rounded-2xl rounded-bl-none px-4 py-3">
                <div className="flex gap-1">
                  <div className="w-2 h-2 bg-slate-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                  <div className="w-2 h-2 bg-slate-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                  <div className="w-2 h-2 bg-slate-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                </div>
              </div>
            </div>
          )}

          <div ref={scrollRef} />
        </div>
      </ScrollArea>

      {/* AI Suggestions */}
      {showSuggestions && suggestions.length > 0 && (
        <div className="px-4 py-2 bg-slate-900 border-t border-slate-800">
          <div className="flex items-center gap-2 mb-2">
            <Sparkles className="h-4 w-4 text-blue-400" />
            <p className="text-xs text-slate-400 font-medium">AI Suggestions</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {suggestions.map((suggestion, index) => (
              <button
                key={index}
                onClick={() => handleSuggestionClick(suggestion)}
                className="px-3 py-2 bg-slate-800 hover:bg-blue-600/20 border border-slate-700 hover:border-blue-600/50 rounded-lg text-sm text-slate-300 hover:text-blue-300 transition-colors"
              >
                {suggestion}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Input Area */}
      <div className="p-4 bg-slate-900 border-t border-slate-800">
        <div className="flex gap-2">
          <Textarea
            value={inputValue}
            onChange={(e) => handleInputChange(e.target.value)}
            onKeyDown={handleKeyPress}
            placeholder="Type a message..."
            className="min-h-[60px] max-h-[120px] resize-none bg-slate-800 border-slate-700 text-white placeholder:text-slate-500"
            rows={1}
          />
          <Button
            onClick={handleSend}
            disabled={!inputValue.trim()}
            className="bg-blue-600 hover:bg-blue-700 h-[60px] px-6"
          >
            <Send className="h-5 w-5" />
          </Button>
        </div>
        <p className="text-xs text-slate-500 mt-2">
          Press Enter to send, Shift+Enter for new line
        </p>
      </div>
    </div>
  );
}
