"""Seed career paths data."""
import asyncio
import json
from sqlmodel import SQLModel
from app.db.session import engine, AsyncSessionLocal
from app.models.career_path import CareerPath


CAREER_PATHS = [
    {
        "title": "Software Engineer",
        "description": "Design, develop, and maintain software systems. Software engineers build applications, services, and platforms that power modern businesses and consumer products. The role spans front-end, back-end, and full-stack development, requiring strong problem-solving skills and proficiency in programming languages.",
        "skills_required": json.dumps(["Python", "JavaScript", "Java", "SQL", "Git", "Data Structures", "Algorithms", "REST APIs", "Cloud Computing", "Agile"]),
        "avg_salary_min": 85000,
        "avg_salary_max": 165000,
        "growth_outlook": "HIGH",
        "education_required": "Bachelor's in Computer Science or related field",
        "milestones": json.dumps([
            {"year": "0-2", "title": "Junior Engineer", "salary_range": "85K-110K"},
            {"year": "2-5", "title": "Mid-Level Engineer", "salary_range": "110K-140K"},
            {"year": "5-8", "title": "Senior Engineer", "salary_range": "140K-180K"},
            {"year": "8+", "title": "Staff/Principal Engineer", "salary_range": "180K-250K+"},
        ]),
        "related_roles": json.dumps(["Backend Developer", "Frontend Developer", "Full Stack Developer", "DevOps Engineer", "Mobile Developer"]),
        "category": "Technology",
    },
    {
        "title": "Data Scientist",
        "description": "Extract insights from data using statistical analysis, machine learning, and data visualization. Data scientists work at the intersection of business strategy and technology, turning raw data into actionable intelligence that drives decision-making across organizations.",
        "skills_required": json.dumps(["Python", "R", "SQL", "Machine Learning", "Statistics", "TensorFlow", "Pandas", "Data Visualization", "Big Data", "A/B Testing"]),
        "avg_salary_min": 90000,
        "avg_salary_max": 160000,
        "growth_outlook": "HIGH",
        "education_required": "Master's or PhD in Data Science, Statistics, or related field",
        "milestones": json.dumps([
            {"year": "0-2", "title": "Junior Data Scientist", "salary_range": "90K-115K"},
            {"year": "2-5", "title": "Data Scientist", "salary_range": "115K-145K"},
            {"year": "5-8", "title": "Senior Data Scientist", "salary_range": "145K-185K"},
            {"year": "8+", "title": "Principal Data Scientist", "salary_range": "185K-250K+"},
        ]),
        "related_roles": json.dumps(["Machine Learning Engineer", "Data Analyst", "Data Engineer", "AI Researcher", "Business Intelligence Analyst"]),
        "category": "Data Science",
    },
    {
        "title": "UX Designer",
        "description": "Create intuitive, accessible, and delightful user experiences for digital products. UX designers combine research, design thinking, and prototyping to ensure products meet user needs while achieving business goals. The role requires empathy, creativity, and systematic design processes.",
        "skills_required": json.dumps(["Figma", "User Research", "Wireframing", "Prototyping", "Design Thinking", "Usability Testing", "Information Architecture", "Visual Design", "HTML/CSS", "Accessibility"]),
        "avg_salary_min": 70000,
        "avg_salary_max": 140000,
        "growth_outlook": "MEDIUM",
        "education_required": "Bachelor's in Design, HCI, or related field",
        "milestones": json.dumps([
            {"year": "0-2", "title": "Junior UX Designer", "salary_range": "70K-90K"},
            {"year": "2-5", "title": "UX Designer", "salary_range": "90K-120K"},
            {"year": "5-8", "title": "Senior UX Designer", "salary_range": "120K-155K"},
            {"year": "8+", "title": "UX Lead/Principal", "salary_range": "155K-200K+"},
        ]),
        "related_roles": json.dumps(["UI Designer", "Product Designer", "Interaction Designer", "UX Researcher", "Design Manager"]),
        "category": "Design",
    },
    {
        "title": "Digital Marketing Manager",
        "description": "Plan, execute, and optimize digital marketing campaigns across channels including SEO, SEM, social media, email, and content marketing. Digital marketing managers drive brand awareness, lead generation, and customer acquisition through data-driven strategies and creative campaigns.",
        "skills_required": json.dumps(["SEO/SEM", "Google Analytics", "Social Media Marketing", "Content Strategy", "Email Marketing", "PPC Advertising", "Marketing Automation", "A/B Testing", "CRM", "Copywriting"]),
        "avg_salary_min": 60000,
        "avg_salary_max": 120000,
        "growth_outlook": "MEDIUM",
        "education_required": "Bachelor's in Marketing, Business, or related field",
        "milestones": json.dumps([
            {"year": "0-2", "title": "Marketing Coordinator", "salary_range": "60K-75K"},
            {"year": "2-5", "title": "Digital Marketing Specialist", "salary_range": "75K-95K"},
            {"year": "5-8", "title": "Digital Marketing Manager", "salary_range": "95K-130K"},
            {"year": "8+", "title": "VP of Marketing / CMO", "salary_range": "130K-200K+"},
        ]),
        "related_roles": json.dumps(["Content Marketing Manager", "SEO Specialist", "Social Media Manager", "Growth Marketing Manager", "Brand Manager"]),
        "category": "Marketing",
    },
    {
        "title": "Financial Analyst",
        "description": "Analyze financial data, prepare reports, and provide recommendations to guide business decisions. Financial analysts evaluate investment opportunities, assess financial performance, create forecasts, and help organizations optimize their financial strategies and resource allocation.",
        "skills_required": json.dumps(["Financial Modeling", "Excel", "SQL", "Data Analysis", "Forecasting", "Valuation", "Bloomberg Terminal", "Risk Analysis", "Accounting", "Power BI"]),
        "avg_salary_min": 65000,
        "avg_salary_max": 130000,
        "growth_outlook": "MEDIUM",
        "education_required": "Bachelor's in Finance, Accounting, or Economics; CFA preferred",
        "milestones": json.dumps([
            {"year": "0-2", "title": "Junior Financial Analyst", "salary_range": "65K-80K"},
            {"year": "2-5", "title": "Financial Analyst", "salary_range": "80K-105K"},
            {"year": "5-8", "title": "Senior Financial Analyst", "salary_range": "105K-140K"},
            {"year": "8+", "title": "Finance Director / CFO", "salary_range": "140K-250K+"},
        ]),
        "related_roles": json.dumps(["Investment Analyst", "Risk Analyst", "Budget Analyst", "Portfolio Manager", "Corporate Finance Manager"]),
        "category": "Finance",
    },
    {
        "title": "DevOps Engineer",
        "description": "Bridge the gap between development and operations by automating infrastructure, managing CI/CD pipelines, and ensuring system reliability. DevOps engineers design and maintain the deployment infrastructure, monitor system health, and implement automation to accelerate software delivery.",
        "skills_required": json.dumps(["Docker", "Kubernetes", "AWS/Azure/GCP", "CI/CD", "Terraform", "Linux", "Python", "Monitoring", "Networking", "Security"]),
        "avg_salary_min": 90000,
        "avg_salary_max": 170000,
        "growth_outlook": "HIGH",
        "education_required": "Bachelor's in Computer Science, IT, or related field",
        "milestones": json.dumps([
            {"year": "0-2", "title": "Junior DevOps Engineer", "salary_range": "90K-115K"},
            {"year": "2-5", "title": "DevOps Engineer", "salary_range": "115K-145K"},
            {"year": "5-8", "title": "Senior DevOps Engineer", "salary_range": "145K-185K"},
            {"year": "8+", "title": "DevOps Architect / SRE Lead", "salary_range": "185K-250K+"},
        ]),
        "related_roles": json.dumps(["Site Reliability Engineer", "Cloud Engineer", "Platform Engineer", "Infrastructure Engineer", "Systems Administrator"]),
        "category": "DevOps",
    },
    {
        "title": "Product Manager",
        "description": "Define product vision, strategy, and roadmap while coordinating cross-functional teams to deliver impactful products. Product managers serve as the intersection of business, technology, and user experience, making strategic decisions about what to build and why.",
        "skills_required": json.dumps(["Product Strategy", "User Research", "Data Analysis", "Agile/Scrum", "Roadmapping", "Stakeholder Management", "Market Research", "SQL", "A/B Testing", "Communication"]),
        "avg_salary_min": 95000,
        "avg_salary_max": 175000,
        "growth_outlook": "HIGH",
        "education_required": "Bachelor's in Business, Computer Science, or related field; MBA preferred",
        "milestones": json.dumps([
            {"year": "0-2", "title": "Associate Product Manager", "salary_range": "95K-115K"},
            {"year": "2-5", "title": "Product Manager", "salary_range": "115K-150K"},
            {"year": "5-8", "title": "Senior Product Manager", "salary_range": "150K-190K"},
            {"year": "8+", "title": "VP of Product / CPO", "salary_range": "190K-300K+"},
        ]),
        "related_roles": json.dumps(["Technical Product Manager", "Growth Product Manager", "Product Owner", "Program Manager", "Chief Product Officer"]),
        "category": "Product",
    },
    {
        "title": "Technical Support Engineer",
        "description": "Provide expert technical assistance to customers and internal teams, resolving complex issues and ensuring smooth product operation. Support engineers diagnose problems, create solutions, document processes, and serve as the bridge between customers and product development teams.",
        "skills_required": json.dumps(["Troubleshooting", "Customer Service", "Linux/Windows", "Networking", "SQL", "Ticketing Systems", "Documentation", "Remote Support", "Scripting", "Product Knowledge"]),
        "avg_salary_min": 50000,
        "avg_salary_max": 95000,
        "growth_outlook": "MEDIUM",
        "education_required": "Bachelor's in IT, Computer Science, or related field",
        "milestones": json.dumps([
            {"year": "0-2", "title": "Support Specialist", "salary_range": "50K-65K"},
            {"year": "2-5", "title": "Support Engineer", "salary_range": "65K-85K"},
            {"year": "5-8", "title": "Senior Support Engineer", "salary_range": "85K-105K"},
            {"year": "8+", "title": "Support Manager / Director", "salary_range": "105K-150K+"},
        ]),
        "related_roles": json.dumps(["IT Support Specialist", "Customer Success Manager", "Systems Administrator", "Help Desk Technician", "Technical Account Manager"]),
        "category": "Support",
    },
]


async def seed():
    """Seed career paths into the database."""
    async with engine.begin() as conn:
        await conn.run_sync(SQLModel.metadata.create_all)

    async with AsyncSessionLocal() as session:
        # Check if already seeded
        from sqlalchemy import select, func
        from app.models.career_path import CareerPath
        count = await session.scalar(select(func.count()).select_from(CareerPath))
        if count > 0:
            print(f"Career paths already seeded ({count} paths exist). Skipping.")
            return

        for path_data in CAREER_PATHS:
            path = CareerPath(**path_data)
            session.add(path)

        await session.commit()
        print(f"Seeded {len(CAREER_PATHS)} career paths successfully.")


if __name__ == "__main__":
    asyncio.run(seed())
