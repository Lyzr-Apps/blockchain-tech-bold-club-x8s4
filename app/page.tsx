'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { cn, generateUUID } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from '@/components/ui/sheet'
import { Loader2 } from 'lucide-react'
import { IoSend, IoAdd, IoChatbubbleEllipses, IoMenu, IoCube, IoTime, IoTrash } from 'react-icons/io5'

// --- Constants ---
const AGENT_ID = '69a06637d52d9d2eb3b1f621'
const STORAGE_KEY = 'blockchaininsight-conversations'

const STARTER_QUESTIONS = [
  'What is blockchain?',
  'Explain DeFi',
  'How do NFTs work?',
  'What is a smart contract?',
  'What is proof of stake?',
]

// --- Types ---
interface Message {
  id: string
  role: 'user' | 'agent'
  content: string
  timestamp: number
  topic?: string
  relatedTopics?: string[]
  error?: boolean
}

interface Conversation {
  id: string
  title: string
  sessionId: string
  createdAt: number
  messages: Message[]
}

// --- Sample Data ---
const SAMPLE_CONVERSATIONS: Conversation[] = [
  {
    id: 'sample-1',
    title: 'What is blockchain?',
    sessionId: 'sample-session-1',
    createdAt: Date.now() - 3600000,
    messages: [
      { id: 's1-m1', role: 'user', content: 'What is blockchain?', timestamp: Date.now() - 3600000 },
      {
        id: 's1-m2',
        role: 'agent',
        content: '## What is Blockchain?\n\nA **blockchain** is a distributed, decentralized, public ledger that records transactions across many computers. It ensures that no single record can be altered retroactively without altering all subsequent blocks.\n\n### Key Characteristics\n\n- **Decentralization**: No single authority controls the network\n- **Immutability**: Once data is recorded, it cannot be changed\n- **Transparency**: All transactions are visible to network participants\n- **Security**: Cryptographic hashing protects data integrity\n\n### How It Works\n\n1. A transaction is requested\n2. The transaction is broadcast to a peer-to-peer network\n3. Validators confirm the transaction using consensus mechanisms\n4. The verified transaction is combined with others to form a new block\n5. The new block is added to the existing chain permanently',
        timestamp: Date.now() - 3599000,
        topic: 'Blockchain Fundamentals',
        relatedTopics: ['Distributed Ledger Technology', 'Consensus Mechanisms', 'Cryptographic Hashing', 'Decentralization'],
      },
    ],
  },
  {
    id: 'sample-2',
    title: 'Explain DeFi',
    sessionId: 'sample-session-2',
    createdAt: Date.now() - 7200000,
    messages: [
      { id: 's2-m1', role: 'user', content: 'Explain DeFi', timestamp: Date.now() - 7200000 },
      {
        id: 's2-m2',
        role: 'agent',
        content: '## Decentralized Finance (DeFi)\n\n**DeFi** refers to financial services built on blockchain technology that operate without traditional intermediaries like banks or brokerages.\n\n### Core Components\n\n- **Lending & Borrowing**: Platforms like Aave and Compound allow users to lend assets and earn interest\n- **Decentralized Exchanges (DEXs)**: Uniswap and SushiSwap enable peer-to-peer token trading\n- **Yield Farming**: Users provide liquidity to earn rewards\n- **Stablecoins**: Cryptocurrencies pegged to stable assets like USD\n\n### Advantages\n\n1. **Permissionless**: Anyone with an internet connection can participate\n2. **Composable**: DeFi protocols can be combined like building blocks\n3. **Transparent**: All transactions are on-chain and auditable',
        timestamp: Date.now() - 7199000,
        topic: 'Decentralized Finance',
        relatedTopics: ['Smart Contracts', 'Liquidity Pools', 'Yield Farming', 'DEX'],
      },
    ],
  },
  {
    id: 'sample-3',
    title: 'How do NFTs work?',
    sessionId: 'sample-session-3',
    createdAt: Date.now() - 86400000,
    messages: [
      { id: 's3-m1', role: 'user', content: 'How do NFTs work?', timestamp: Date.now() - 86400000 },
      {
        id: 's3-m2',
        role: 'agent',
        content: '## Non-Fungible Tokens (NFTs)\n\nAn **NFT** is a unique digital asset stored on a blockchain that represents ownership of a specific item such as art, music, or virtual real estate.\n\n### How NFTs Work\n\n- **Minting**: Creating an NFT by publishing a smart contract on the blockchain\n- **Ownership**: The blockchain records who owns each NFT\n- **Trading**: NFTs can be bought and sold on marketplaces like OpenSea\n- **Royalties**: Creators can earn royalties on secondary sales\n\n### Use Cases\n\n1. Digital art and collectibles\n2. Gaming assets and virtual worlds\n3. Music and entertainment rights\n4. Real-world asset tokenization',
        timestamp: Date.now() - 86399000,
        topic: 'NFTs',
        relatedTopics: ['ERC-721', 'Digital Art', 'Smart Contracts', 'Tokenization'],
      },
    ],
  },
]

// --- ErrorBoundary ---
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-primary text-primary-foreground text-sm"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// --- Markdown Renderer ---
function formatInline(text: string): React.ReactNode {
  const codeSegments = text.split(/`([^`]+)`/g)
  const processedParts: React.ReactNode[] = []

  codeSegments.forEach((segment, idx) => {
    if (idx % 2 === 1) {
      processedParts.push(
        <code key={`c-${idx}`} className="bg-secondary px-1.5 py-0.5 text-xs font-mono text-accent">
          {segment}
        </code>
      )
    } else {
      const boldParts = segment.split(/\*\*(.*?)\*\*/g)
      boldParts.forEach((part, bIdx) => {
        if (bIdx % 2 === 1) {
          processedParts.push(
            <strong key={`b-${idx}-${bIdx}`} className="font-bold">
              {part}
            </strong>
          )
        } else if (part) {
          processedParts.push(part)
        }
      })
    }
  })

  return processedParts.length > 0 ? <>{processedParts}</> : text
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-1.5">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return (
            <h4 key={i} className="font-bold text-sm mt-3 mb-1 text-accent">
              {line.slice(4)}
            </h4>
          )
        if (line.startsWith('## '))
          return (
            <h3 key={i} className="font-bold text-base mt-3 mb-1 text-primary">
              {line.slice(3)}
            </h3>
          )
        if (line.startsWith('# '))
          return (
            <h2 key={i} className="font-bold text-lg mt-4 mb-2 text-primary">
              {line.slice(2)}
            </h2>
          )
        if (line.startsWith('- ') || line.startsWith('* '))
          return (
            <li key={i} className="ml-4 list-disc text-sm leading-relaxed">
              {formatInline(line.slice(2))}
            </li>
          )
        if (/^\d+\.\s/.test(line))
          return (
            <li key={i} className="ml-4 list-decimal text-sm leading-relaxed">
              {formatInline(line.replace(/^\d+\.\s/, ''))}
            </li>
          )
        if (!line.trim()) return <div key={i} className="h-1" />
        return (
          <p key={i} className="text-sm leading-relaxed">
            {formatInline(line)}
          </p>
        )
      })}
    </div>
  )
}

// --- Relative Time ---
function getRelativeTime(timestamp: number): string {
  const diff = Date.now() - timestamp
  const seconds = Math.floor(diff / 1000)
  const minutes = Math.floor(seconds / 60)
  const hours = Math.floor(minutes / 60)
  const days = Math.floor(hours / 24)

  if (seconds < 60) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  if (hours < 24) return `${hours}h ago`
  if (days < 7) return `${days}d ago`
  return new Date(timestamp).toLocaleDateString()
}

// --- Typing Indicator ---
function TypingIndicator() {
  return (
    <div className="flex items-start gap-3 mb-4">
      <div className="w-8 h-8 bg-secondary flex items-center justify-center flex-shrink-0 border border-border">
        <IoCube className="w-4 h-4 text-primary" />
      </div>
      <div className="bg-card border border-border px-4 py-3">
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
          <span className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
          <span className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
        </div>
      </div>
    </div>
  )
}

// --- Sidebar Content ---
function SidebarInner({
  conversations,
  currentConversationId,
  onSelectConversation,
  onNewChat,
  onDeleteConversation,
}: {
  conversations: Conversation[]
  currentConversationId: string | null
  onSelectConversation: (id: string) => void
  onNewChat: () => void
  onDeleteConversation: (id: string) => void
}) {
  return (
    <div className="flex flex-col h-full bg-card">
      <div className="p-4 border-b border-border">
        <div className="flex items-center gap-2">
          <IoCube className="w-6 h-6 text-primary" />
          <span className="font-bold text-base tracking-tight font-mono text-foreground">BlockchainInsight</span>
        </div>
      </div>

      <div className="p-3">
        <Button onClick={onNewChat} className="w-full justify-start gap-2 bg-primary text-primary-foreground hover:bg-primary/90 font-medium text-sm">
          <IoAdd className="w-4 h-4" />
          New Chat
        </Button>
      </div>

      <Separator />

      <ScrollArea className="flex-1">
        <div className="p-2 space-y-1">
          {conversations.length === 0 && (
            <p className="text-xs text-muted-foreground px-3 py-4 text-center">No conversations yet</p>
          )}
          {conversations.map((convo) => (
            <div
              key={convo.id}
              className={cn(
                'group flex items-center gap-2 px-3 py-2 cursor-pointer transition-colors text-sm border border-transparent hover:bg-secondary',
                currentConversationId === convo.id && 'bg-secondary border-border'
              )}
              onClick={() => onSelectConversation(convo.id)}
            >
              <IoChatbubbleEllipses className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium truncate text-foreground">{convo.title}</p>
                <p className="text-[10px] text-muted-foreground flex items-center gap-1">
                  <IoTime className="w-2.5 h-2.5" />
                  {getRelativeTime(convo.createdAt)}
                </p>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  onDeleteConversation(convo.id)
                }}
                className="opacity-0 group-hover:opacity-100 transition-opacity p-1 hover:text-destructive"
                aria-label="Delete conversation"
              >
                <IoTrash className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      </ScrollArea>

      <div className="p-3 border-t border-border">
        <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
          <div className="w-1.5 h-1.5 rounded-full bg-accent" />
          <span className="font-mono">Blockchain Explainer Agent</span>
        </div>
      </div>
    </div>
  )
}

// --- Welcome Screen ---
function WelcomeScreen({ onQuestionClick }: { onQuestionClick: (q: string) => void }) {
  return (
    <div className="flex-1 flex items-center justify-center p-6">
      <div className="max-w-lg text-center space-y-6">
        <div className="flex justify-center">
          <div className="w-16 h-16 bg-secondary border border-border flex items-center justify-center">
            <IoCube className="w-8 h-8 text-primary" />
          </div>
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight font-mono text-foreground mb-2">BlockchainInsight</h1>
          <p className="text-sm text-muted-foreground leading-relaxed max-w-sm mx-auto">
            Your AI-powered guide to blockchain technology. Ask anything about crypto, DeFi, NFTs, smart contracts, and more.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {STARTER_QUESTIONS.map((question) => (
            <button
              key={question}
              onClick={() => onQuestionClick(question)}
              className="text-left px-4 py-3 bg-card border border-border text-sm text-foreground hover:border-primary hover:bg-secondary transition-colors"
            >
              {question}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

// --- Message Bubble ---
function MessageBubble({
  message,
  onRelatedTopicClick,
}: {
  message: Message
  onRelatedTopicClick: (topic: string) => void
}) {
  if (message.role === 'user') {
    return (
      <div className="flex justify-end mb-4">
        <div className="max-w-[80%] md:max-w-[60%] bg-primary text-primary-foreground px-4 py-3">
          <p className="text-sm">{message.content}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex items-start gap-3 mb-4">
      <div className="w-8 h-8 bg-secondary flex items-center justify-center flex-shrink-0 border border-border">
        <IoCube className="w-4 h-4 text-primary" />
      </div>
      <div className="max-w-[80%] md:max-w-[70%] space-y-2">
        <div className="bg-card border border-border px-4 py-3">
          {message.error ? (
            <p className="text-sm text-destructive">{message.content}</p>
          ) : (
            renderMarkdown(message.content)
          )}
        </div>
        {message.topic && (
          <Badge variant="outline" className="text-[10px] font-mono border-primary/40 text-primary">
            {message.topic}
          </Badge>
        )}
        {Array.isArray(message?.relatedTopics) && message.relatedTopics.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {message.relatedTopics.map((topic) => (
              <button
                key={topic}
                onClick={() => onRelatedTopicClick(`Tell me about ${topic}`)}
                className="text-[11px] px-2 py-1 bg-secondary border border-border text-muted-foreground hover:text-foreground hover:border-accent transition-colors font-mono"
              >
                {topic}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// --- Main Page ---
export default function Page() {
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [currentConversationId, setCurrentConversationId] = useState<string | null>(null)
  const [inputValue, setInputValue] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [userId] = useState(() => generateUUID())
  const [showSampleData, setShowSampleData] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [mobileOpen, setMobileOpen] = useState(false)

  const messagesEndRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // Derived
  const displayConversations = showSampleData && conversations.length === 0 ? SAMPLE_CONVERSATIONS : conversations
  const currentConversation = displayConversations.find((c) => c.id === currentConversationId) ?? null
  const currentMessages = currentConversation?.messages ?? []

  // Load from localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      if (stored) {
        const parsed = JSON.parse(stored)
        if (Array.isArray(parsed)) {
          setConversations(parsed)
        }
      }
    } catch {
      // ignore
    }
  }, [])

  // Persist to localStorage
  useEffect(() => {
    if (conversations.length > 0) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations))
      } catch {
        // ignore
      }
    }
  }, [conversations])

  // Auto-scroll
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [currentMessages, isLoading])

  // Textarea resize
  const handleTextareaChange = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInputValue(e.target.value)
    const ta = e.target
    ta.style.height = 'auto'
    ta.style.height = `${Math.min(ta.scrollHeight, 150)}px`
  }, [])

  // New Chat
  const handleNewChat = useCallback(() => {
    setCurrentConversationId(null)
    setInputValue('')
    setMobileOpen(false)
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
    }
  }, [])

  // Select conversation
  const handleSelectConversation = useCallback((id: string) => {
    setCurrentConversationId(id)
    setMobileOpen(false)
  }, [])

  // Delete conversation
  const handleDeleteConversation = useCallback(
    (id: string) => {
      setConversations((prev) => {
        const filtered = prev.filter((c) => c.id !== id)
        if (filtered.length === 0) {
          try {
            localStorage.removeItem(STORAGE_KEY)
          } catch {
            // ignore
          }
        }
        return filtered
      })
      if (currentConversationId === id) {
        setCurrentConversationId(null)
      }
    },
    [currentConversationId]
  )

  // Send message
  const handleSend = useCallback(
    async (messageText?: string) => {
      const text = (messageText ?? inputValue).trim()
      if (!text || isLoading) return

      setInputValue('')
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto'
      }

      let conversationId = currentConversationId
      let sessionId = currentConversation?.sessionId ?? generateUUID()

      // Create new conversation if needed
      if (!conversationId || !conversations.find((c) => c.id === conversationId)) {
        conversationId = generateUUID()
        sessionId = generateUUID()
        const newConvo: Conversation = {
          id: conversationId,
          title: text.length > 40 ? text.slice(0, 40) + '...' : text,
          sessionId,
          createdAt: Date.now(),
          messages: [],
        }
        setConversations((prev) => [newConvo, ...prev])
        setCurrentConversationId(conversationId)
      }

      // Add user message
      const userMessage: Message = {
        id: generateUUID(),
        role: 'user',
        content: text,
        timestamp: Date.now(),
      }

      const capturedConvoId = conversationId
      setConversations((prev) =>
        prev.map((c) =>
          c.id === capturedConvoId ? { ...c, messages: [...c.messages, userMessage] } : c
        )
      )

      // Call agent
      setIsLoading(true)
      setActiveAgentId(AGENT_ID)

      try {
        const result = await callAIAgent(text, AGENT_ID, {
          user_id: userId,
          session_id: sessionId,
        })

        let agentMessage: Message

        if (result.success && result.response?.status === 'success') {
          const responseText =
            result.response.result?.response ??
            result.response.result?.text ??
            result.response.message ??
            'No response received.'
          const topic = result.response.result?.topic ?? ''
          const relatedTopics = Array.isArray(result.response.result?.related_topics)
            ? result.response.result.related_topics
            : []

          agentMessage = {
            id: generateUUID(),
            role: 'agent',
            content: typeof responseText === 'string' ? responseText : JSON.stringify(responseText),
            timestamp: Date.now(),
            topic,
            relatedTopics,
          }
        } else {
          agentMessage = {
            id: generateUUID(),
            role: 'agent',
            content: result.error ?? result.response?.message ?? 'An error occurred. Please try again.',
            timestamp: Date.now(),
            error: true,
          }
        }

        setConversations((prev) =>
          prev.map((c) =>
            c.id === capturedConvoId ? { ...c, messages: [...c.messages, agentMessage] } : c
          )
        )
      } catch {
        const errorMessage: Message = {
          id: generateUUID(),
          role: 'agent',
          content: 'Network error. Please check your connection and try again.',
          timestamp: Date.now(),
          error: true,
        }
        setConversations((prev) =>
          prev.map((c) =>
            c.id === capturedConvoId ? { ...c, messages: [...c.messages, errorMessage] } : c
          )
        )
      } finally {
        setIsLoading(false)
        setActiveAgentId(null)
      }
    },
    [inputValue, isLoading, currentConversationId, currentConversation, conversations, userId]
  )

  // Retry last failed
  const handleRetry = useCallback(() => {
    if (!currentConversation) return
    const msgs = currentConversation.messages
    for (let i = msgs.length - 1; i >= 0; i--) {
      if (msgs[i].role === 'user') {
        const lastMsg = msgs[msgs.length - 1]
        if (lastMsg?.error) {
          setConversations((prev) =>
            prev.map((c) =>
              c.id === currentConversation.id
                ? { ...c, messages: c.messages.slice(0, -1) }
                : c
            )
          )
        }
        handleSend(msgs[i].content)
        break
      }
    }
  }, [currentConversation, handleSend])

  // Keyboard
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault()
        handleSend()
      }
    },
    [handleSend]
  )

  // Related topic click
  const handleRelatedTopicClick = useCallback(
    (topic: string) => {
      handleSend(topic)
    },
    [handleSend]
  )

  return (
    <ErrorBoundary>
      <div className="min-h-screen h-screen flex bg-background text-foreground font-sans">
        {/* Desktop Sidebar */}
        <div className="hidden md:flex w-64 flex-shrink-0 border-r border-border">
          <div className="w-full">
            <SidebarInner
              conversations={displayConversations}
              currentConversationId={currentConversationId}
              onSelectConversation={handleSelectConversation}
              onNewChat={handleNewChat}
              onDeleteConversation={handleDeleteConversation}
            />
          </div>
        </div>

        {/* Main Content */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Mobile Top Bar */}
          <div className="md:hidden flex items-center justify-between px-4 py-3 border-b border-border bg-card">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="text-foreground">
                  <IoMenu className="w-5 h-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="p-0 w-72">
                <SheetTitle className="sr-only">Navigation</SheetTitle>
                <SidebarInner
                  conversations={displayConversations}
                  currentConversationId={currentConversationId}
                  onSelectConversation={handleSelectConversation}
                  onNewChat={handleNewChat}
                  onDeleteConversation={handleDeleteConversation}
                />
              </SheetContent>
            </Sheet>
            <div className="flex items-center gap-2">
              <IoCube className="w-5 h-5 text-primary" />
              <span className="font-bold text-sm font-mono">BlockchainInsight</span>
            </div>
            <div className="w-10" />
          </div>

          {/* Desktop Top Bar */}
          <div className="hidden md:flex items-center justify-between px-6 py-2 border-b border-border bg-card">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              {activeAgentId ? (
                <>
                  <Loader2 className="w-3 h-3 animate-spin text-primary" />
                  <span className="font-mono">Agent processing...</span>
                </>
              ) : (
                <>
                  <div className="w-1.5 h-1.5 rounded-full bg-accent" />
                  <span className="font-mono">Ready</span>
                </>
              )}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">Sample Data</span>
              <Switch checked={showSampleData} onCheckedChange={setShowSampleData} />
            </div>
          </div>

          {/* Mobile Sample Data Toggle */}
          <div className="md:hidden flex items-center justify-end px-4 py-1.5 bg-card border-b border-border">
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">Sample Data</span>
              <Switch checked={showSampleData} onCheckedChange={setShowSampleData} />
            </div>
          </div>

          {/* Chat Area */}
          {!currentConversation && !isLoading ? (
            <WelcomeScreen onQuestionClick={(q) => handleSend(q)} />
          ) : (
            <ScrollArea className="flex-1">
              <div className="max-w-3xl mx-auto px-4 py-6">
                {currentMessages.map((msg) => (
                  <MessageBubble
                    key={msg.id}
                    message={msg}
                    onRelatedTopicClick={handleRelatedTopicClick}
                  />
                ))}
                {isLoading && <TypingIndicator />}

                {!isLoading &&
                  currentMessages.length > 0 &&
                  currentMessages[currentMessages.length - 1]?.error && (
                    <div className="flex justify-center mb-4">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleRetry}
                        className="text-xs gap-2 border-destructive text-destructive hover:bg-destructive/10"
                      >
                        Retry
                      </Button>
                    </div>
                  )}

                <div ref={messagesEndRef} />
              </div>
            </ScrollArea>
          )}

          {/* Input Bar */}
          <div className="border-t border-border bg-card p-4">
            <div className="max-w-3xl mx-auto flex items-end gap-2">
              <div className="flex-1">
                <textarea
                  ref={textareaRef}
                  value={inputValue}
                  onChange={handleTextareaChange}
                  onKeyDown={handleKeyDown}
                  placeholder="Ask anything about blockchain..."
                  disabled={isLoading}
                  rows={1}
                  className="w-full resize-none bg-secondary border border-border px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary disabled:opacity-50 font-sans"
                  style={{ maxHeight: '150px' }}
                />
              </div>
              <Button
                onClick={() => handleSend()}
                disabled={isLoading || !inputValue.trim()}
                className="bg-primary text-primary-foreground hover:bg-primary/90 h-[46px] w-[46px] flex-shrink-0 p-0"
              >
                {isLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <IoSend className="w-4 h-4" />
                )}
              </Button>
            </div>
          </div>

          {/* Agent Info Footer */}
          <div className="border-t border-border bg-card px-4 py-2">
            <div className="max-w-3xl mx-auto flex items-center justify-between">
              <div className="flex items-center gap-3 text-[10px] text-muted-foreground font-mono">
                <div className="flex items-center gap-1.5">
                  <IoCube className="w-3 h-3" />
                  <span>Blockchain Explainer Agent</span>
                </div>
                <Separator orientation="vertical" className="h-3" />
                <span className="truncate max-w-[140px]" title={AGENT_ID}>ID: {AGENT_ID.slice(0, 8)}...</span>
              </div>
              <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                {activeAgentId ? (
                  <>
                    <Loader2 className="w-2.5 h-2.5 animate-spin text-primary" />
                    <span>Active</span>
                  </>
                ) : (
                  <>
                    <div className="w-1.5 h-1.5 rounded-full bg-accent" />
                    <span>Idle</span>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </ErrorBoundary>
  )
}
