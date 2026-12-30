import React from 'react';
import PropTypes from 'prop-types';
import { X } from 'lucide-react';
import './Tag.scss';
import { soundManager } from '../../utils/soundUtils';
import clickSoundFile from '../../assets/sounds/click.mp3';

soundManager.loadSound('click', clickSoundFile, 1);

export const Tag = ({
    color = 'orange',
    children,
    removable = false,
    onRemove,
    onClick,
    removeLabel = 'Remove tag',
    enableSound = true,
    className = '',
    ...props
}) => {
    const playClick = () => {
        if (enableSound) soundManager.play('click', 1);
    };

    const handleClick = (e) => {
        if (!onClick) return;
        playClick();
        onClick(e);
    };

    const handleRemove = (e) => {
        e.stopPropagation();
        playClick();
        onRemove?.(e);
    };

    const classes = ['tag', color, removable && 'removable', className]
        .filter(Boolean)
        .join(' ');

    return (
        <span {...props} className={classes} onClick={handleClick}>
            {children}

            {removable && (
                <button
                    type="button"
                    className="tag-remove"
                    onClick={handleRemove}
                    aria-label={removeLabel}
                >
                    <X aria-hidden="true" stroke-width="1.3" />
                </button>
            )}
        </span>
    );
};

Tag.propTypes = {
    color: PropTypes.oneOf([
        'gray', 'red', 'orange', 'yellow', 'lime',
        'green', 'lightBlue', 'blue', 'purple', 'pink',
    ]),
    children: PropTypes.node.isRequired,
    removable: PropTypes.bool,
    onRemove: PropTypes.func,
    onClick: PropTypes.func,
    removeLabel: PropTypes.string,
    enableSound: PropTypes.bool,
    className: PropTypes.string,
};