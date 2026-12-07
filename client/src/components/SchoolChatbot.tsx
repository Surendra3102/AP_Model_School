
import {
    useState,
    useEffect,
    useRef,
    type FormEvent
} from "react";

import {
    Bot,
    X,
    Send,
    Trash2,
    Sparkles,
    UserRound,
    MessageCircle,
    AlertCircle
} from "lucide-react";

import ReactMarkdown from "react-markdown";

import ChatModeSelector from "./chatbot/ChatModeSelector";
import { getChatModes, sendChatMessage, DEFAULT_CHAT_MODE, MAX_CHAT_MESSAGE_LENGTH } from "../services/chatService";
import type { ChatMode, ChatModeInfo, ChatMessage, SchoolChatbotProps } from "../types/chat.types";

import "./SchoolChatbot.css";

// ==========================================
// TYPES
// ==========================================

// ==========================================
// SUGGESTED QUESTIONS
// ==========================================

const principalQuestions = [
    "How many students are registered?",
    "Show today's attendance report.",
    "How many staff members are registered?",
    "Show all class statistics."
];

const staffQuestions = [
    "Which classes are assigned to me?",
    "How many students are in my classes?",
    "Show today's attendance for my classes.",
    "How many boys and girls are in my classes?"
];

// ==========================================
// WELCOME MESSAGE
// ==========================================

const createWelcomeMessage = (): ChatMessage => ({
    id: crypto.randomUUID(),
    role: "assistant",
    content:
        "Hello! 👋 I'm your **School AI Assistant**. How can I help you today?",
    timestamp: new Date().toISOString()
});

// ==========================================
// CHATBOT COMPONENT
// ==========================================

export default function SchoolChatbot({
    role
}: SchoolChatbotProps) {

    const [isOpen, setIsOpen] = useState(false);

    const [messages, setMessages] = useState<ChatMessage[]>(
        () => [createWelcomeMessage()]
    );

    const [input, setInput] = useState("");

    const [isLoading, setIsLoading] = useState(false);

    const [error, setError] = useState("");
    const [availableModes, setAvailableModes] = useState<ChatModeInfo[]>([]);
    const [selectedMode, setSelectedMode] = useState<ChatMode>(DEFAULT_CHAT_MODE);
    const [modesLoading, setModesLoading] = useState(true);
    const [modesError, setModesError] = useState("");
    const [modeRetry, setModeRetry] = useState(0);
    const modesReady = !modesLoading && !modesError &&
        availableModes.some(mode => mode.id === selectedMode);

    useEffect(() => {
        if (!isOpen) return;
        const controller = new AbortController();
        setModesLoading(true);
        setModesError("");
        void getChatModes(controller.signal).then(response => {
            if (controller.signal.aborted) return;
            if (!response.modes.length || !response.modes.some(m => m.id === response.defaultMode)) {
                throw new Error("No valid assistant modes available.");
            }
            setAvailableModes(response.modes);
            setSelectedMode(previous => response.modes.some(m => m.id === previous)
                ? previous : response.defaultMode);
        }).catch(err => {
            if (!controller.signal.aborted) setModesError(err instanceof Error ? err.message : "Unable to load modes.");
        }).finally(() => {
            if (!controller.signal.aborted) setModesLoading(false);
        });
        return () => controller.abort();
    }, [isOpen, modeRetry, role]);

    const messagesEndRef = useRef<HTMLDivElement>(null);

    const inputRef = useRef<HTMLInputElement>(null);

    const requestRef = useRef<AbortController | null>(null);

    const suggestedQuestions = selectedMode === "general"
        ? ["Explain artificial intelligence.", "How can I improve time management?"]
        : selectedMode === "academic"
        ? ["Explain photosynthesis for class 8.", "Create a quiz on fractions."]
        : selectedMode === "analyst"
        ? ["Analyze today's attendance for my authorized classes.", "Compare boys and girls in my authorized student records."]
        : selectedMode === "news" || selectedMode === "web"
        ? []
        : role === "principal" ? principalQuestions : staffQuestions;

    // ======================================
    // AUTOMATIC SCROLLING
    // ======================================

    useEffect(() => {

        if (isOpen) {
            messagesEndRef.current?.scrollIntoView({
                behavior: "smooth"
            });
        }

    }, [messages, isLoading, isOpen, error]);

    // ======================================
    // AUTO FOCUS
    // ======================================

    useEffect(() => {

        if (isOpen && !isLoading) {
            inputRef.current?.focus();
        }

    }, [isOpen, isLoading]);

    // Cancel pending request on unmount

    useEffect(() => {
        return () => {
            requestRef.current?.abort();
        };
    }, []);

    // ======================================
    // SEND MESSAGE
    // ======================================

    const sendMessage = async (question: string) => {

        const cleanMessage = question.trim();

        if (
            !cleanMessage ||
            cleanMessage.length > MAX_CHAT_MESSAGE_LENGTH ||
            !modesReady ||
            requestRef.current
        ) {
            return;
        }

        const requestMode = selectedMode;
        const controller = new AbortController();

        requestRef.current = controller;

        const userMessage: ChatMessage = {
            id: crypto.randomUUID(),
            role: "user",
            content: cleanMessage,
            mode: requestMode,
            timestamp: new Date().toISOString()
        };

        setMessages(previous => [
            ...previous,
            userMessage
        ]);

        setInput("");
        setError("");
        setIsLoading(true);

        try {

            const response = await sendChatMessage(
                { message: cleanMessage, mode: requestMode },
                controller.signal
            );

            if (controller.signal.aborted) {
                return;
            }

            const assistantMessage: ChatMessage = {
                id: crypto.randomUUID(),
                role: "assistant",
                content: response.reply,
                mode: response.mode ?? requestMode,
                timestamp: response.timestamp
            };

            setMessages(previous => [
                ...previous,
                assistantMessage
            ]);

        } catch (err) {

            if (!controller.signal.aborted) {

                setError(
                    err instanceof Error
                        ? err.message
                        : "Unable to connect to AI assistant."
                );

                setMessages(previous => previous.filter(message => message.id !== userMessage.id));
                setInput(cleanMessage);
            }

        } finally {

            if (requestRef.current === controller) {

                requestRef.current = null;

                setIsLoading(false);
            }
        }
    };

    // ======================================
    // FORM SUBMISSION
    // ======================================

    const handleSubmit = (event: FormEvent) => {

        event.preventDefault();

        void sendMessage(input);
    };

    // ======================================
    // CLEAR CHAT
    // ======================================

    const clearChat = () => {

        requestRef.current?.abort();

        requestRef.current = null;

        setMessages([createWelcomeMessage()]);

        setInput("");

        setError("");

        setIsLoading(false);
    };

    // ======================================
    // FORMAT TIME
    // ======================================

    const formatTime = (timestamp: string) => {

        return new Date(timestamp).toLocaleTimeString(
            "en-IN",
            {
                hour: "2-digit",
                minute: "2-digit",
                timeZone: "Asia/Kolkata"
            }
        );
    };

    // ======================================
    // CHATBOT UI
    // ======================================

    return (

        <div className="school-chatbot">

            {/* Floating chatbot button */}

            {!isOpen && (

                <button
                    type="button"
                    className="sc-floating-button"
                    onClick={() => setIsOpen(true)}
                    aria-label="Open school AI assistant"
                    title="School AI Assistant"
                >

                    <Bot size={30} />

                    <span className="sc-online-dot" />

                </button>

            )}

            {/* Chat window */}

            {isOpen && (

                <section
                    className="sc-chat-window"
                    aria-label="School AI Assistant"
                >

                    {/* Header */}

                    <div className="sc-header">

                        <div className="sc-header-avatar">
                            <Bot size={26} />
                        </div>

                        <div className="sc-header-info">

                            <h3>School AI Assistant</h3>

                            <span>
                                <Sparkles size={12} />
                                Powered by Gemini AI
                            </span>

                        </div>

                        <button
                            type="button"
                            className="sc-header-button"
                            onClick={clearChat}
                            title="Clear conversation"
                            aria-label="Clear conversation"
                        >
                            <Trash2 size={18} />
                        </button>

                        <button
                            type="button"
                            className="sc-header-button"
                            onClick={() => setIsOpen(false)}
                            title="Close chatbot"
                            aria-label="Close chatbot"
                        >
                            <X size={22} />
                        </button>

                    </div>

                    <div className="sc-mode-bar">
                        <ChatModeSelector
                            modes={availableModes}
                            selectedMode={selectedMode}
                            onModeChange={mode => {
                                if (!requestRef.current && modesReady) setSelectedMode(mode);
                            }}
                            loading={modesLoading}
                            disabled={isLoading || !modesReady}
                        />
                        {modesError && (
                            <div className="sc-mode-error" role="alert">
                                <span>{modesError}</span>
                                <button type="button" onClick={() => setModeRetry(n => n + 1)}>Retry</button>
                            </div>
                        )}
                    </div>

                    {/* Role information */}

                    <div className="sc-role-banner">

                        <span className="sc-status-dot" />

                        {role === "principal"
                            ? "Principal Assistant"
                            : "Staff Assistant"}

                    </div>

                    {/* Messages */}

                    <div
                        className="sc-messages"
                        role="log"
                        aria-live="polite"
                    >

                        {messages.map(message => (

                            <div
                                key={message.id}
                                className={
                                    `sc-message sc-${message.role}`
                                }
                            >

                                <div className="sc-message-avatar">

                                    {message.role === "assistant"
                                        ? <Bot size={18} />
                                        : <UserRound size={18} />}

                                </div>

                                <div className="sc-message-wrapper">

                                    <div className="sc-message-bubble">

                                        {message.role === "assistant"

                                            ? (
                                                <ReactMarkdown
                                                    skipHtml
                                                    disallowedElements={[
                                                        "img",
                                                        "a"
                                                    ]}
                                                    unwrapDisallowed
                                                >
                                                    {message.content}
                                                </ReactMarkdown>
                                            )

                                            : (
                                                <p>{message.content}</p>
                                            )
                                        }

                                    </div>

                                    <span className="sc-message-time">
                                        {message.mode && `${availableModes.find(m => m.id === message.mode)?.name ?? message.mode} · `}
                                        {formatTime(message.timestamp)}
                                    </span>

                                </div>

                            </div>

                        ))}

                        {/* Suggested questions */}

                        {messages.length === 1 && !isLoading && modesReady && (

                            <div className="sc-suggestions">

                                <h4>
                                    <MessageCircle size={14} />
                                    Suggested questions
                                </h4>

                                {suggestedQuestions.map(question => (

                                    <button
                                        type="button"
                                        key={question}
                                        onClick={() => {
                                            void sendMessage(question);
                                        }}
                                    >
                                        {question}
                                    </button>

                                ))}

                            </div>

                        )}

                        {/* Typing animation */}

                        {isLoading && (

                            <div className="sc-message sc-assistant">

                                <div className="sc-message-avatar">
                                    <Bot size={18} />
                                </div>

                                <div
                                    className="sc-typing"
                                    aria-label="AI is generating a response"
                                >
                                    <span />
                                    <span />
                                    <span />
                                </div>

                            </div>

                        )}

                        {/* Error message */}

                        {error && (

                            <div className="sc-error" role="alert">

                                <AlertCircle size={17} />

                                <span>{error}</span>

                            </div>

                        )}

                        <div ref={messagesEndRef} />

                    </div>

                    {/* Input area */}

                    <div className="sc-footer">

                        <form
                            className="sc-input-form"
                            onSubmit={handleSubmit}
                        >

                            <input
                                ref={inputRef}
                                type="text"
                                value={input}
                                onChange={event =>
                                    setInput(event.target.value)
                                }
                                placeholder="Ask a question..."
                                maxLength={MAX_CHAT_MESSAGE_LENGTH}
                                disabled={isLoading || !modesReady}
                                aria-label="Chat message"
                            />

                            <button
                                type="submit"
                                disabled={!input.trim() || isLoading || !modesReady}
                                aria-label="Send message"
                            >
                                <Send size={20} />
                            </button>

                        </form>

                        <p className="sc-disclaimer">
                            AI can make mistakes. Verify important
                            information and avoid sharing personal data.
                        </p>

                    </div>

                </section>

            )}

        </div>
    );
}
