import React, { useState, useEffect, useLayoutEffect, useContext } from 'react';
import './Select.scss';
import { motion } from 'motion/react';
// Change icon library here: swap this import for any component that renders an icon.
import { ChevronDown as DefaultSelectIcon } from 'lucide-react';
import { soundManager } from '../../utils/soundUtils';
import clickSoundFile from '../../assets/sounds/click.mp3';
import PropTypes from 'prop-types';
import { DropdownWrapperContext } from '../dropdown/Dropdown';

soundManager.loadSound('click', clickSoundFile, 1);

// Animates a wrapper rather than the SVG path, so it works with any icon.
const AnimatedIcon = ({ icon: Icon, isOpen, duration = 0.2 }) => (
    <motion.span
        className="select-icon"
        aria-hidden="true"
        style={{ display: 'inline-flex', flexShrink: 0 }}
        initial={false}
        animate={{ scaleY: isOpen ? -1 : 1 }}
        transition={{ duration }}
    >
        <Icon size={20} strokeWidth={3} />
    </motion.span>
);

const toDisplay = (value) => {
    if (!value) return null;
    return React.isValidElement(value) ? value : <span className="item-label">{value}</span>;
};

export const Select = React.forwardRef(function Select(
    {
        label = null,
        placeholder = 'Placeholder',
        disabled = false,
        error = false,
        enableSound = true,
        onToggle,
        soundVolume = 1,
        value: valueProp,
        icon = DefaultSelectIcon,
        children,
    },
    buttonRef
) {
    const context = useContext(DropdownWrapperContext);

    const [active, setActive] = useState(false);
    const [input, setInput] = useState(typeof valueProp === 'string' ? valueProp : '');
    const [display, setDisplay] = useState(() => toDisplay(valueProp));

    // Sync direct value prop when controlled from outside
    useEffect(() => {
        if (valueProp !== undefined) {
            setInput(typeof valueProp === 'string' ? valueProp : '');
            setDisplay(toDisplay(valueProp));
        }
    }, [valueProp]);

    // Preload the click sound once on mount
    useEffect(() => {
        if (enableSound) {
            const preloadAudio = new Audio(clickSoundFile);
            preloadAudio.load();
            window._preloadedAudio = preloadAudio;
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const setValue = (displayNode, rawText) => {
        if (valueProp === undefined) {
            setInput(rawText ?? '');
            setDisplay(displayNode ?? null);
        }
        setActive(false);
    };

    // Layout effect so a <GroupItem selected> default shows before first paint.
    useLayoutEffect(() => {
        context?.registerSetValue?.(setValue);
        return () => context?.registerSetValue?.(null);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [context, valueProp]);

    const toggleSelect = () => {
        if (disabled) return;

        if (enableSound) {
            soundManager.play('click', soundVolume);
        }

        // DropdownWrapper owns open state if present; otherwise manage it locally.
        const next = !(context?.toggle ? context.isOpen : active);
        if (context?.toggle) {
            context.toggle();
        } else {
            setActive(next);
        }
        onToggle?.(next);
    };

    const triggerRef = buttonRef ?? context?.triggerRef;
    const resolvedLabel = children ?? label;
    const isExpanded = context?.isOpen ?? active;

    return (
        <div className="select">
            {resolvedLabel && <label><p>{resolvedLabel}</p></label>}
            <button
                type="button"
                ref={triggerRef}
                className={`select-wrapper ${error ? 'error' : ''}`}
                onMouseDown={toggleSelect}
                aria-expanded={isExpanded}
                disabled={disabled}
                value={input}
            >
                {display
                    ? <div className="select-value">{display}</div>
                    : input !== ''
                        ? <p>{input}</p>
                        : <p className="placeholder">{placeholder}</p>
                }
                <AnimatedIcon icon={icon} isOpen={isExpanded} />
            </button>
        </div>
    );
});

Select.displayName = 'Select';

Select.propTypes = {
    label: PropTypes.string,
    placeholder: PropTypes.string,
    disabled: PropTypes.bool,
    error: PropTypes.bool,
    enableSound: PropTypes.bool,
    onToggle: PropTypes.func,
    soundVolume: PropTypes.number,
    value: PropTypes.oneOfType([PropTypes.string, PropTypes.node]),
    icon: PropTypes.elementType,
    // Read by DropdownWrapper, which shows the search box inside the menu
    search: PropTypes.bool,
    searchPlaceholder: PropTypes.string,
    children: PropTypes.node,
};