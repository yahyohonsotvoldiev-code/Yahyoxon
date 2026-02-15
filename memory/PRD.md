# MessageCraft - WeChat AI Negotiator PRD

## Original Problem Statement
AI-powered WeChat messaging assistant that helps users send professional messages. Features Google/WeChat/iCloud auth, chat-style interface with dark UI, AI message generation (natural & professional versions), and WeChat send simulation.

## Architecture
- **Frontend**: React 19 + Tailwind CSS + Framer Motion + Shadcn/UI
- **Backend**: FastAPI + MongoDB (Motor async driver)
- **AI**: OpenAI GPT-5.2 via Emergent Integrations
- **Auth**: Emergent Google OAuth + Mock WeChat/iCloud

## User Personas
1. **International Traders** - Need culturally-aware business messages
2. **Sourcing Agents** - Require quick professional communications
3. **Business Professionals** - Want tone-appropriate WeChat messages

## Core Requirements (Static)
- [x] User authentication (Google real, WeChat/iCloud mock)
- [x] Premium dark UI with glassmorphism
- [x] AI message generation (2 versions)
- [x] Version selection and preview
- [x] WeChat send simulation
- [x] Conversation history
- [x] Landing page with hero, problem section, how-it-works

## What's Been Implemented (Jan 15, 2026)
### MVP Features
- Landing page with "Negotiate Smarter. Close Faster." hero
- Auth page with Google OAuth + Mock WeChat/iCloud
- Dashboard with sidebar (New Conversation, History, Settings)
- AI message generation using GPT-5.2
- Two message versions: Natural & Professional
- Version selection with visual feedback
- Send to WeChat preview modal
- Conversation CRUD operations
- Chat history sidebar
- User profile in settings

### Technical Implementation
- Full backend API with 12+ endpoints
- MongoDB models for users, sessions, conversations, messages
- Emergent Auth integration for Google OAuth
- Session management with cookies
- CORS configured for production

## Prioritized Backlog
### P0 (Critical)
- [x] Core message generation flow
- [x] Authentication system
- [x] Dashboard UI

### P1 (High Priority)
- [ ] Real WeChat API integration (requires business verification)
- [ ] Message templates/presets
- [ ] Chinese language support in UI

### P2 (Medium Priority)
- [ ] Message history search
- [ ] Export conversations
- [ ] Multi-language AI responses
- [ ] Team/organization features

## Next Tasks
1. Add message templates for common negotiations
2. Implement saved phrases/quick replies
3. Add analytics dashboard for sent messages
4. Consider PostgreSQL migration for subscriptions
