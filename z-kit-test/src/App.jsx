import { useState } from 'react';
import {
    Button,
    Dropdown,
    DropdownGroup,
    DropdownTrigger,
    DropdownWrapper,
    EmailInput,
    GroupItem,
    Input,
    PhoneInput,
    Search,
    Textarea,
} from 'z-kit';
import 'z-kit/styles.css';
import './App.css';

const topics = [
    'Product demo',
    'Pricing and plans',
    'Technical support',
    'Partnership',
    'Account management',
    'Billing and payments',
    'Feature request',
    'Other inquiry',
];

function App() {
    const [form, setForm] = useState({
        name: '',
        email: '',
        phone: '',
        company: '',
        website: '',
        topic: '',
        details: '',
    });
    const [status, setStatus] = useState(null);

    const updateField = (field) => (value) => {
        setForm((current) => ({ ...current, [field]: value }));
        setStatus(null);
    };

    const handleSubmit = (event) => {
        event.preventDefault();

        if (!form.name.trim() || !form.email.trim() || !form.topic || !form.details.trim()) {
            setStatus({
                type: 'error',
                message: 'Please complete your name, email, topic, and project details.',
            });
            return;
        }

        setStatus({
            type: 'success',
            message: 'Thanks for reaching out. Your request is ready to be sent.',
        });
    };

    return (
        <main className="app-shell">
            <div className="contact-layout">
                <section className="contact-intro" aria-labelledby="page-title">
                    <div className="brand-mark" aria-hidden="true">Z</div>
                    <p className="eyebrow">LET'S TALK</p>
                    <h1 className="page-title" id="page-title">Good things start with a conversation.</h1>
                    <p className="intro-copy">
                        Tell us a little about what you need. Our team will help you find the right next step.
                    </p>
                    <div className="response-note">
                        <span className="status-dot" aria-hidden="true" />
                        <span>Usually responds within one business day</span>
                    </div>
                </section>

                <section className="form-card" aria-labelledby="form-title">
                    <header className="form-heading">
                        <div>
                            <p className="eyebrow">CONTACT FORM</p>
                            <h2 id="form-title">How can we help?</h2>
                        </div>
                        <span className="required-note">* Required</span>
                    </header>

                    <form className="contact-form" onSubmit={handleSubmit} noValidate>
                        <div className="form-grid">
                            <div className="form-field">
                                <Input
                                    label="Full name *"
                                    placeholder="Your name"
                                    onChange={updateField('name')}
                                />
                            </div>
                            <div className="form-field">
                                <EmailInput
                                    label="Work email *"
                                    placeholder="you@company.com"
                                    onChange={updateField('email')}
                                />
                            </div>
                            <div className="form-field">
                                <PhoneInput
                                    label="Phone number"
                                    placeholder="+1 555 000 0000"
                                    onChange={updateField('phone')}
                                />
                            </div>
                            <div className="form-field">
                                <Input
                                    label="Company"
                                    placeholder="Company name"
                                    onChange={updateField('company')}
                                />
                            </div>
                            <div className="form-field form-field--full">
                                <label className="field-label" htmlFor="search-input">Company website</label>
                                <Search
                                    placeholder="Search or enter a website"
                                    enableFavicon={false}
                                    onChange={updateField('website')}
                                />
                            </div>
                            <div className="form-field form-field--full">
                                <span className="field-label" id="topic-label">What can we help with? *</span>
                                <DropdownWrapper
                                    value={form.topic}
                                    onValueChange={updateField('topic')}
                                >
                                    <DropdownTrigger>
                                        <button
                                            className={`topic-trigger${form.topic ? ' has-value' : ''}`}
                                            type="button"
                                            aria-labelledby="topic-label"
                                            aria-haspopup="listbox"
                                        >
                                            <span>{form.topic || 'Choose a topic'}</span>
                                            <svg viewBox="0 0 24 24" aria-hidden="true">
                                                <path d="m6 9 6 6 6-6" />
                                            </svg>
                                        </button>
                                    </DropdownTrigger>
                                    <Dropdown maxHeight={220}>
                                        <DropdownGroup>
                                            {topics.map((topic) => (
                                                <GroupItem key={topic}>{topic}</GroupItem>
                                            ))}
                                        </DropdownGroup>
                                    </Dropdown>
                                </DropdownWrapper>
                            </div>
                            <div className="form-field form-field--full">
                                <Textarea
                                    label="Project details *"
                                    placeholder="What are you hoping to achieve?"
                                    maxLength={600}
                                    showIcon
                                    onChange={updateField('details')}
                                />
                            </div>
                        </div>

                        <div className="form-footer">
                            <p className="privacy-note">Your information stays private and is only used to respond to your request.</p>
                            <Button variant="primary" size="large" submit>
                                Send request
                                <svg viewBox="0 0 24 24" aria-hidden="true">
                                    <path d="M5 12h14M13 6l6 6-6 6" />
                                </svg>
                            </Button>
                        </div>

                        {status && (
                            <p className={`form-status form-status--${status.type}`} role={status.type === 'error' ? 'alert' : 'status'}>
                                {status.message}
                            </p>
                        )}
                    </form>
                </section>
            </div>
        </main>
    );
}

export default App;