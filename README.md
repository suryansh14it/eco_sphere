EcoSphere - Environmental Collaboration Platform
EcoSphere is a comprehensive platform that connects governments, NGOs, researchers, and communities to collaborate on environmental conservation projects.

🌿 Features
Multi-Role System: Dedicated dashboards for government agencies, NGOs, researchers, and community members
Project Management: Create, track, and manage environmental initiatives
XP & Rewards: Gamified system with EcoTokens to incentivize participation
Environmental Education: Quizzes, research papers, and educational content
Real-Time Monitoring: Track project progress, attendance, and impact metrics
Location-Based: GPS integration for project sites and issue reporting
Impact Tracking: Measure environmental metrics like CO₂ reduction and trees planted
Multilingual Support: Available in English, Hindi, Bengali, Tamil, and more

🛠️ Tech Stack
Frontend: Next.js 13 with TypeScript
UI Components: Tailwind CSS, shadcn/ui
Authentication: Custom auth system
Database: MongoDB
Blockchain: EcoToken smart contract (ERC20)
APIs: RESTful endpoints for all services

🚀 Getting Started
1. Clone the repository:git clone https://github.com/suryansh14it/eco_sphere.git
cd eco_sphere
2. Install dependencies: npm install 
3. Configure environment variables:cp .env.example .env.local
4. Start the development server: npm run dev

🧪 Demo Data
Fill an empty development database with a presentation-ready, Kolkata-focused
dataset (13 projects, 117 volunteer signups, 10 funding requests, 10 public
issues, workspaces with photos/notices/attendance, and a populated feed):

```
pnpm install
pnpm seed
pnpm dev
```

`pnpm seed` reads `MONGODB_URI` from `.env.local` and only replaces documents
owned by the demo accounts, so it is safe to re-run. Demo logins all use the
password `Demo@1234`:

| Role       | Email                   | Profile                        |
| ---------- | ----------------------- | ------------------------------ |
| Government | gov@ecosphere.dev       | Dr. Anirban Chatterjee         |
| NGO        | ngo@ecosphere.dev       | Sabuj Bangla Foundation        |
| NGO        | prakriti@ecosphere.dev  | Prakriti Raksha Trust          |
| NGO        | neer@ecosphere.dev      | Neer Sathi Foundation          |
| Community  | user@ecosphere.dev      | Arnab Mukherjee (7,840 XP)     |

📁 Project Structure

eco_sphere/
├── app/             # Next.js 13 app router pages
├── components/      # Reusable UI components
├── config/         # Configuration files
├── eco-token/      # Blockchain integration
├── hooks/          # Custom React hooks
├── lib/            # Utility functions
├── models/         # Database models
├── public/         # Static assets
└── styles/         # Global styles


🌱 Environmental Impact Tracking
CO₂ reduction measurement
Tree planting verification
Water conservation metrics
Biodiversity assessment
Waste management tracking

🔐 Security Features
Role-based access control
Secure payment processing
Data encryption
GPS location verification
Environmental data validation

📄 Documentation
SETUP_GUIDE.md - Detailed setup instructions
ECOTOKEN_INTEGRATION.md - EcoToken system details
PAYMENT_SYSTEM.md - Payment processing documentation
🤝 Contributing
currently not accepting contributions

📜 License
This project is licensed under the MIT License - see the LICENSE file for details.

🌍 Support
For support or collaboration inquiries, please open an issue or contact our team.
