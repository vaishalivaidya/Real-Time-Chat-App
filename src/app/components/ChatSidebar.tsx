import { Users, MessageCircle, LogOut, Plus } from 'lucide-react';
import { Button } from './ui/button';
import { ScrollArea } from './ui/scroll-area';
import { Avatar, AvatarFallback } from './ui/avatar';
import { Badge } from './ui/badge';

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

interface ChatSidebarProps {
  currentUser: User;
  chats: Chat[];
  users: User[];
  selectedChatId: string | null;
  showUserList: boolean;
  onSelectChat: (chatId: string) => void;
  onCreateChat: (userId: string) => void;
  onToggleUserList: () => void;
  onLogout: () => void;
}

export function ChatSidebar({
  currentUser,
  chats,
  users,
  selectedChatId,
  showUserList,
  onSelectChat,
  onCreateChat,
  onToggleUserList,
  onLogout,
}: ChatSidebarProps) {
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
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const hours = Math.floor(diff / (1000 * 60 * 60));

    if (hours < 1) return 'Just now';
    if (hours < 24) return `${hours}h ago`;
    return date.toLocaleDateString();
  };

  return (
    <div className="w-80 bg-slate-900 border-r border-slate-800 flex flex-col">
      {/* Header */}
      <div className="p-4 border-b border-slate-800">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <Avatar className="h-10 w-10 bg-blue-600">
              <AvatarFallback className="bg-blue-600 text-white">
                {getInitials(currentUser.name)}
              </AvatarFallback>
            </Avatar>
            <div>
              <h3 className="font-semibold text-white">{currentUser.name}</h3>
              <p className="text-xs text-slate-400">{currentUser.email}</p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={onLogout}
            className="text-slate-400 hover:text-white"
          >
            <LogOut className="h-5 w-5" />
          </Button>
        </div>

        <div className="flex gap-2">
          <Button
            variant={!showUserList ? 'default' : 'outline'}
            size="sm"
            className={`flex-1 ${!showUserList ? 'bg-blue-600 hover:bg-blue-700' : 'bg-slate-800 border-slate-700 hover:bg-slate-700'}`}
            onClick={() => !showUserList && onToggleUserList()}
          >
            <MessageCircle className="h-4 w-4 mr-2" />
            Chats
          </Button>
          <Button
            variant={showUserList ? 'default' : 'outline'}
            size="sm"
            className={`flex-1 ${showUserList ? 'bg-blue-600 hover:bg-blue-700' : 'bg-slate-800 border-slate-700 hover:bg-slate-700'}`}
            onClick={() => showUserList && onToggleUserList()}
          >
            <Users className="h-4 w-4 mr-2" />
            Users
          </Button>
        </div>
      </div>

      {/* Chat/User List */}
      <ScrollArea className="flex-1">
        {showUserList ? (
          <div className="p-2">
            <h4 className="text-xs font-semibold text-slate-400 px-3 py-2">
              All Users
            </h4>
            {users.length === 0 ? (
              <div className="text-center py-8 text-slate-500">
                <Users className="h-12 w-12 mx-auto mb-2 opacity-50" />
                <p className="text-sm">No users found</p>
              </div>
            ) : (
              users.map((user) => (
                <button
                  key={user.id}
                  onClick={() => onCreateChat(user.id)}
                  className="w-full px-3 py-3 rounded-lg hover:bg-slate-800 transition-colors text-left flex items-center gap-3"
                >
                  <div className="relative">
                    <Avatar className="h-10 w-10 bg-slate-700">
                      <AvatarFallback className="bg-slate-700 text-white">
                        {getInitials(user.name)}
                      </AvatarFallback>
                    </Avatar>
                    {user.status === 'online' && (
                      <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 rounded-full border-2 border-slate-900" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-white truncate">{user.name}</p>
                    <p className="text-xs text-slate-400 truncate">{user.email}</p>
                  </div>
                  <Badge
                    variant={user.status === 'online' ? 'default' : 'secondary'}
                    className={`text-xs ${user.status === 'online' ? 'bg-green-500/20 text-green-400' : 'bg-slate-700 text-slate-400'}`}
                  >
                    {user.status}
                  </Badge>
                </button>
              ))
            )}
          </div>
        ) : (
          <div className="p-2">
            <h4 className="text-xs font-semibold text-slate-400 px-3 py-2">
              Recent Chats
            </h4>
            {chats.length === 0 ? (
              <div className="text-center py-8 text-slate-500">
                <MessageCircle className="h-12 w-12 mx-auto mb-2 opacity-50" />
                <p className="text-sm">No chats yet</p>
                <p className="text-xs mt-1">Start a conversation!</p>
              </div>
            ) : (
              chats.map((chat) => {
                const otherUser = chat.participantsData[0];
                if (!otherUser) return null;

                return (
                  <button
                    key={chat.id}
                    onClick={() => onSelectChat(chat.id)}
                    className={`w-full px-3 py-3 rounded-lg transition-colors text-left flex items-center gap-3 ${
                      selectedChatId === chat.id
                        ? 'bg-blue-600'
                        : 'hover:bg-slate-800'
                    }`}
                  >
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
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1">
                        <p className="font-medium text-white truncate">
                          {otherUser.name}
                        </p>
                        {chat.lastMessage && (
                          <span className="text-xs text-slate-400">
                            {formatTime(chat.updatedAt)}
                          </span>
                        )}
                      </div>
                      {chat.lastMessage && (
                        <p className="text-sm text-slate-400 truncate">
                          {chat.lastMessage.content}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        )}
      </ScrollArea>
    </div>
  );
}
