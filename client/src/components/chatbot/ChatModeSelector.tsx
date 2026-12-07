import {
    useEffect,
    useId,
    useRef,
    useState
} from "react";

import {
    Sparkles,
    School,
    Brain,
    GraduationCap,
    Newspaper,
    Globe,
    ChartNoAxesCombined,
    ChevronDown,
    Check,
    LoaderCircle
} from "lucide-react";

import type { LucideIcon } from "lucide-react";

import type {
    ChatMode,
    ChatModeInfo
} from "../../types/chat.types";

import "./ChatModeSelector.css";

// ==========================================
// COMPONENT PROPS
// ==========================================

interface ChatModeSelectorProps {
    modes: ChatModeInfo[];
    selectedMode: ChatMode;
    onModeChange: (mode: ChatMode) => void;
    disabled?: boolean;
    loading?: boolean;
}

// ==========================================
// MODE ICONS
// ==========================================

const modeIcons: Record<ChatMode, LucideIcon> = {
    auto: Sparkles,
    school: School,
    general: Brain,
    academic: GraduationCap,
    news: Newspaper,
    web: Globe,
    analyst: ChartNoAxesCombined
};

// ==========================================
// COMPONENT
// ==========================================

const ChatModeSelector = ({
    modes,
    selectedMode,
    onModeChange,
    disabled = false,
    loading = false
}: ChatModeSelectorProps) => {

    const [isOpen, setIsOpen] = useState(false);

    const containerRef = useRef<HTMLDivElement>(null);

    const triggerRef = useRef<HTMLButtonElement>(null);

    const menuId = useId();

    // ======================================
    // CURRENT MODE
    // ======================================

    const currentMode = modes.find(
        mode => mode.id === selectedMode
    );

    const CurrentIcon =
        modeIcons[selectedMode] ?? Sparkles;

    const isDisabled =
        disabled || loading || modes.length === 0;

    // ======================================
    // CLOSE ON OUTSIDE CLICK
    // ======================================

    useEffect(() => {

        if (!isOpen) return;

        const handleOutsideClick = (
            event: PointerEvent
        ) => {

            if (
                event.target instanceof Node &&
                !containerRef.current?.contains(
                    event.target
                )
            ) {
                setIsOpen(false);
            }
        };

        const handleEscape = (
            event: KeyboardEvent
        ) => {

            if (event.key === "Escape") {

                setIsOpen(false);

                triggerRef.current?.focus();
            }
        };

        document.addEventListener(
            "pointerdown",
            handleOutsideClick
        );

        document.addEventListener(
            "keydown",
            handleEscape
        );

        return () => {

            document.removeEventListener(
                "pointerdown",
                handleOutsideClick
            );

            document.removeEventListener(
                "keydown",
                handleEscape
            );
        };

    }, [isOpen]);

    // ======================================
    // HANDLE MODE SELECTION
    // ======================================

    const handleSelectMode = (
        mode: ChatMode
    ) => {

        if (isDisabled) return;

        if (mode !== selectedMode) {
            onModeChange(mode);
        }

        setIsOpen(false);

        triggerRef.current?.focus();
    };

    // ======================================
    // RENDER
    // ======================================

    return (

        <div
            className="cms-container"
            ref={containerRef}
        >

            <button
                ref={triggerRef}
                type="button"
                className="cms-trigger"
                disabled={isDisabled}
                aria-expanded={isOpen && !isDisabled}
                aria-controls={menuId}
                aria-label={
                    `Assistant mode: ${
                        currentMode?.name ?? "Auto"
                    }`
                }
                onClick={() => {
                    setIsOpen(previous => !previous);
                }}
            >

                <span className="cms-trigger-icon">

                    {loading ? (

                        <LoaderCircle
                            size={18}
                            className="cms-spinner"
                            aria-hidden="true"
                        />

                    ) : (

                        <CurrentIcon
                            size={18}
                            aria-hidden="true"
                        />

                    )}

                </span>

                <span className="cms-trigger-label">

                    {loading
                        ? "Loading modes..."
                        : currentMode?.name ?? "Auto"
                    }

                </span>

                <ChevronDown
                    size={17}
                    aria-hidden="true"
                    className={
                        `cms-chevron ${
                            isOpen && !isDisabled
                                ? "cms-chevron-open"
                                : ""
                        }`
                    }
                />

            </button>

            {/* MODE OPTIONS */}

            {isOpen && !isDisabled && (

                <div
                    id={menuId}
                    className="cms-dropdown"
                    role="group"
                    aria-label="Available assistant modes"
                >

                    <div className="cms-dropdown-heading">

                        Select assistant mode

                    </div>

                    <div className="cms-options">

                        {modes.map(mode => {

                            const ModeIcon =
                                modeIcons[mode.id]
                                ?? Sparkles;

                            const isSelected =
                                mode.id === selectedMode;

                            return (

                                <button
                                    key={mode.id}
                                    type="button"
                                    className={
                                        `cms-option ${
                                            isSelected
                                                ? "cms-option-selected"
                                                : ""
                                        }`
                                    }
                                    aria-pressed={isSelected}
                                    onClick={() => {
                                        handleSelectMode(
                                            mode.id
                                        );
                                    }}
                                >

                                    <span
                                        className="cms-option-icon"
                                    >

                                        <ModeIcon
                                            size={21}
                                            aria-hidden="true"
                                        />

                                    </span>

                                    <span
                                        className="cms-option-content"
                                    >

                                        <span
                                            className="cms-option-name"
                                        >
                                            {mode.name}
                                        </span>

                                        <span
                                            className="cms-option-description"
                                        >
                                            {mode.description}
                                        </span>

                                    </span>

                                    {isSelected && (

                                        <Check
                                            size={18}
                                            className="cms-selected-icon"
                                            aria-hidden="true"
                                        />

                                    )}

                                </button>

                            );
                        })}

                    </div>

                    <div className="cms-dropdown-footer">

                        Assistant modes respect your
                        existing access permissions.

                    </div>

                </div>

            )}

        </div>

    );
};

export default ChatModeSelector;