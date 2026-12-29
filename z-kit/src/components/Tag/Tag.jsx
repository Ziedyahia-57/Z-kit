import React from "react";
import './Tag.scss';
import PropTypes from "prop-types";
import { soundManager } from '../../utils/soundUtils';
import clickSoundFile from '../../assets/sounds/click.mp3';

soundManager.loadSound('click', clickSoundFile, 1);

export const Tag = ({
    color = "orange",
    label = "Tag",
    tagType = "label",
    icon = "chart",
    removable = false,
    onClick,
    onRemove,
    enableSound = true,
}) => {
    // Automatically show the icon when one is explicitly provided.
    const showIcon = tagType === 'label & icon' || icon != null;

    const renderIcon = () => {
        if (!showIcon) return null;

        const iconToRender = icon || 'chart';

        if (typeof iconToRender === 'string') {
            const iconMap = {
                chart: (
                    <svg viewBox="0 0 24 24">
                        <path d="M21 12c.552 0 1.005-.449.95-.998a10 10 0 0 0-8.953-8.951c-.55-.055-.998.398-.998.95v8a1 1 0 0 0 1 1z" />
                        <path d="M21.21 15.89A10 10 0 1 1 8 2.83" />
                    </svg>
                ),
                clock: (
                    <svg viewBox="0 0 24 24">
                        <circle cx="12" cy="12" r="10" />
                        <path d="M12 6v6l4 2" />
                    </svg>
                ),
                star: (
                    <svg viewBox="0 0 24 24">
                        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                    </svg>
                ),
                check: (
                    <svg viewBox="0 0 24 24">
                        <polyline points="20 6 9 17 4 12" />
                    </svg>
                ),
                error: (
                    <svg viewBox="0 0 24 24">
                        <path d="M18 6 6 18" />
                        <path d="m6 6 12 12" />
                    </svg>
                ),
                plus: (
                    <svg viewBox="0 0 24 24">
                        <line x1="12" y1="5" x2="12" y2="19" />
                        <line x1="5" y1="12" x2="19" y2="12" />
                    </svg>
                ),
            };

            const mappedIcon = iconMap[iconToRender] || iconMap.chart;

            return React.cloneElement(mappedIcon, {
                className: 'tag-icon',
                'aria-hidden': true,
            });
        }

        if (React.isValidElement(iconToRender)) {
            return React.cloneElement(iconToRender, {
                className: `tag-icon ${iconToRender.props.className || ''}`.trim(),
                'aria-hidden': true,
            });
        }

        return null;
    };

    const handleRemove = (e) => {
        e.stopPropagation();

        if (enableSound) {
            soundManager.play('click', 1);
        }

        onRemove?.(e);
    };

    const handleClick = (e) => {
        if (enableSound) {
            soundManager.play('click', 1);
        }

        onClick?.(e);
    };

    return (
        <div className={`tag ${color}`} onClick={handleClick}>
            {showIcon && renderIcon()}

            <small>{label}</small>

            {removable && (
                <div
                    className="close"
                    onClick={handleRemove}
                    role="button"
                    tabIndex={0}
                    aria-label="Remove tag"
                    onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleRemove(e);
                        }
                    }}
                >
                    <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                    >
                        <path d="M18 6 6 18" />
                        <path d="m6 6 12 12" />
                    </svg>
                </div>
            )}
        </div>
    );
};

Tag.propTypes = {
    color: PropTypes.oneOf([
        'gray', 'red', 'orange', 'yellow', 'lime',
        'green', 'lightBlue', 'blue', 'purple', 'pink'
    ]),
    label: PropTypes.string,
    tagType: PropTypes.oneOf(['label', 'label & icon']),
    icon: PropTypes.oneOfType([
        PropTypes.string,
        PropTypes.element,
        PropTypes.node,
    ]),
    removable: PropTypes.bool,
    onClick: PropTypes.func,
    onRemove: PropTypes.func,
    enableSound: PropTypes.bool,
};

Tag.defaultProps = {
    color: 'orange',
    label: 'Tag',
    tagType: 'label',
    icon: null,
    removable: false,
    enableSound: true,
};