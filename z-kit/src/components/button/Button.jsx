import React, { useContext, useState } from 'react';
import './Button.scss';
import { ChevronDown } from "lucide-react";
import { soundManager } from '../../utils/soundUtils.js';
import clickSoundFile from '../../assets/sounds/click.mp3';
import { DropdownWrapperContext } from '../dropdown/Dropdown';

// Load sound once (could be done in a central location)
soundManager.loadSound('click', clickSoundFile, 1);

export const Button = React.forwardRef(function Button({
    variant = "primary",
    size = "small",
    disabled = false,
    monochrome = false,
    submit = false,
    onClick,
    enableSound = false,
    dropdown = false,
    dropdownPosition = "right",
    chevronIcon: ChevronIcon = ChevronDown,
    dropdownLabel = "More options",
    onToggle,
    children
}, buttonRef) {
    const context = useContext(DropdownWrapperContext);
    // Only used when there is no DropdownWrapper, same as Select
    const [active, setActive] = useState(false);
    const isExpanded = context?.isOpen ?? active;

    const classes = ['button', variant, size, monochrome && 'monochrome']
        .filter(Boolean)
        .join(' ');

    const playClick = () => {
        if (enableSound) soundManager.play('click');
    };

    const handleClick = (e) => {
        onClick?.(e);
        playClick();
    };

    const toggleDropdown = () => {
        if (disabled) return;
        playClick();

        const willOpen = !isExpanded;
        if (context?.toggle) {
            context.toggle();
        } else {
            setActive(willOpen);
        }
        onToggle?.(willOpen);
    };

    const mainButton = (
        <button
            ref={dropdown ? undefined : buttonRef}
            className={dropdown ? `${classes} button-main` : classes}
            disabled={disabled}
            type={submit ? "submit" : "button"}
            onClick={handleClick}
        >
            {children}
        </button>
    );

    if (!dropdown) return mainButton;

    const toggleButton = (
        <button
            ref={buttonRef ?? context?.triggerRef}
            type="button"
            className={`${classes} button-toggle`}
            disabled={disabled}
            // Mouse: toggle on mousedown, like Select
            onMouseDown={(e) => e.button === 0 && toggleDropdown()}
            // Keyboard (Enter/Space) fires a click with detail 0
            onClick={(e) => e.detail === 0 && toggleDropdown()}
            aria-label={dropdownLabel}
            aria-haspopup="true"
            aria-expanded={isExpanded}
        >
            <span className="chevron" aria-hidden="true">
                <ChevronIcon />
            </span>
        </button>
    );

    const isLeft = dropdownPosition === "left";

    return (
        <div className={`button-group dropdown-${isLeft ? "left" : "right"}${isExpanded ? " button-group--open" : ""}`}>
            {isLeft ? toggleButton : mainButton}
            {isLeft ? mainButton : toggleButton}
        </div>
    );
});