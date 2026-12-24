// Accordion.jsx with external control support
import React, { useState } from "react";
import PropTypes from "prop-types";
import { ChevronDown } from "lucide-react";
import "./Accordion.scss";
import { soundManager } from "../../utils/soundUtils";
import clickSoundFile from "../../assets/sounds/click.mp3";

// Load sound once (could be done in a central location)
soundManager.loadSound("click", clickSoundFile, 1);

export class Accordion extends React.Component {
  state = { active: false };

  // Controlled when `checked` is provided, otherwise internal state
  isActive() {
    return this.props.checked ?? this.state.active;
  }

  toggleAccordion = () => {
    const { checked, enableSound, soundVolume, disabled, onToggle } =
      this.props;

    if (disabled) return;

    if (enableSound) {
      soundManager.play("click", soundVolume);
    }

    const next = !this.isActive();

    if (checked === undefined) {
      this.setState({ active: next }, () => onToggle?.(next));
    } else {
      onToggle?.(next);
    }
  };

  handleKeyDown = (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault(); // stop Space from scrolling the page
      this.toggleAccordion();
    }
  };

  render() {
    const { question, answer, disabled, customClass, icon } = this.props;
    const active = this.isActive();

    return (
      <div
        className={`accordion ${active ? "accordion--open" : ""} ${disabled ? "accordion--disabled" : ""} ${customClass}`}
        onClick={this.toggleAccordion}
        onKeyDown={this.handleKeyDown}
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-expanded={active}
        aria-disabled={disabled}
      >
        <div className="title">
          <h6>{question}</h6>
          <span className="chevron" aria-hidden="true">
            {icon}
          </span>
        </div>
        <div className={`content ${active ? "open" : "closed"}`}>
          <div>
            <p>{answer}</p>
          </div>
        </div>
      </div>
    );
  }
}

Accordion.propTypes = {
  question: PropTypes.string.isRequired,
  answer: PropTypes.string.isRequired,
  disabled: PropTypes.bool,
  soundVolume: PropTypes.number,
  enableSound: PropTypes.bool,
  onToggle: PropTypes.func,
  customClass: PropTypes.string,
  checked: PropTypes.bool, // controlled mode
  icon: PropTypes.node, // any down-pointing chevron SVG icon
};

Accordion.defaultProps = {
  question: "Click to expand",
  answer: "Content goes here",
  disabled: false,
  enableSound: true,
  soundVolume: 1,
  customClass: "",
  icon: <ChevronDown strokeWidth={2.5} />,
};

export function AccordionGroup({
  children,
  allowMultiple = false,
  customClass = "",
}) {
  // Keys of open items, most recently opened last
  const [openKeys, setOpenKeys] = useState([]);

  const toggle = (key, isOpen) => {
    setOpenKeys((prev) => {
      const others = prev.filter((k) => k !== key);
      if (!isOpen) return allowMultiple ? others : [];
      return allowMultiple ? [...others, key] : [key];
    });
  };

  return (
    <div className={`accordion-group ${customClass}`}>
      {React.Children.toArray(children).map((child) => {
        const { checked, onToggle } = child.props;
        const isOpen = allowMultiple
          ? openKeys.includes(child.key)
          : openKeys[openKeys.length - 1] === child.key;

        return React.cloneElement(child, {
          // An item with its own `checked` prop stays under your control
          checked: checked ?? isOpen,
          onToggle: (next) => {
            toggle(child.key, next);
            onToggle?.(next);
          },
        });
      })}
    </div>
  );
}

AccordionGroup.propTypes = {
  children: PropTypes.node,
  allowMultiple: PropTypes.bool,
  customClass: PropTypes.string,
};