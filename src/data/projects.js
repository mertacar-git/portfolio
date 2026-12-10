export const projects = [
  {
    "id": 107,
    "title": "FLW VECTOR",
    "description": "SITL mission planning and telemetry review, with a Windows serial receiver and an ESP32 sensor prototype. Physical hardware acceptance remains pending.",
    "image": process.env.PUBLIC_URL + "/images/projects/flw-vector.png",
    "technologies": ["React", "TypeScript", "FastAPI", "MAVLink", "ArduPilot"],
    "category": "Control systems",
    "liveUrl": "https://mertacar-git.github.io/mission-control/",
    "githubUrl": "https://github.com/mertacar-git/mission-control",
    "featured": true,
    "publishDate": "2026-10-17"
  },
  {
    "id": 101,
    "title": "Flight Telemetry Analyzer",
    "description": "Analyze altitude, speed, and battery readings from flight CSV logs, with threshold alerts and exportable reports.",
    "image": process.env.PUBLIC_URL + "/images/projects/flight-telemetry-analyzer.jpg",
    "technologies": [
      "Python",
      "Streamlit",
      "JavaScript",
      "Numerical Analysis"
    ],
    "category": "Flight data",
    "liveUrl": "https://mertacar-git.github.io/flight-telemetry-analyzer/",
    "githubUrl": "https://github.com/mertacar-git/flight-telemetry-analyzer",
    "featured": true,
    "publishDate": "2026-10-14"
  },
  {
    "id": 102,
    "title": "OrbitWatch",
    "description": "SGP4 satellite positions, ground tracks, and observer pass predictions with offline examples and TLE validation.",
    "image": process.env.PUBLIC_URL + "/images/projects/orbitwatch.jpg",
    "technologies": [
      "Python",
      "Streamlit",
      "JavaScript",
      "SGP4"
    ],
    "category": "Space",
    "liveUrl": "https://mertacar-git.github.io/orbitwatch/",
    "githubUrl": "https://github.com/mertacar-git/orbitwatch",
    "featured": true,
    "publishDate": "2026-10-14"
  },
  {
    "id": 103,
    "title": "Flight Control Lab",
    "description": "Compare PID settings and disturbance responses in a numerical flight-control simulation.",
    "image": process.env.PUBLIC_URL + "/images/projects/flight-control-lab.jpg",
    "technologies": [
      "Python",
      "Streamlit",
      "JavaScript",
      "Numerical Analysis"
    ],
    "category": "Control systems",
    "liveUrl": "https://mertacar-git.github.io/flight-control-lab/",
    "githubUrl": "https://github.com/mertacar-git/flight-control-lab",
    "featured": true,
    "publishDate": "2026-10-14"
  },
  {
    "id": 104,
    "title": "Rocket Flight Lab",
    "description": "Explore vertical rocket flight with changing mass, atmospheric drag, and RK4 integration.",
    "image": process.env.PUBLIC_URL + "/images/projects/rocket-flight-lab.jpg",
    "technologies": [
      "Python",
      "Streamlit",
      "JavaScript",
      "Numerical Analysis"
    ],
    "category": "Simulation",
    "liveUrl": "https://mertacar-git.github.io/rocket-flight-lab/",
    "githubUrl": "https://github.com/mertacar-git/rocket-flight-lab",
    "featured": true,
    "publishDate": "2026-10-14"
  },
  {
    "id": 105,
    "title": "Aero Telemetry Protocol",
    "description": "Binary telemetry with CRC checks, Python and C++ codecs, stream recovery, and packet sequence tracking.",
    "image": process.env.PUBLIC_URL + "/images/projects/aero-telemetry-protocol.jpg",
    "technologies": [
      "C++",
      "Python",
      "CRC",
      "JavaScript"
    ],
    "category": "Systems software",
    "liveUrl": "https://mertacar-git.github.io/aero-telemetry-protocol/",
    "githubUrl": "https://github.com/mertacar-git/aero-telemetry-protocol",
    "featured": true,
    "publishDate": "2026-10-14"
  },
  {
    "id": 106,
    "title": "Wing Design Lab",
    "description": "Compare analytical wing geometry and aerodynamics, including trapezoidal planforms and NACA profiles.",
    "image": process.env.PUBLIC_URL + "/images/projects/wing-design-lab.jpg",
    "technologies": [
      "Python",
      "Streamlit",
      "JavaScript",
      "Numerical Analysis"
    ],
    "category": "Aerodynamics",
    "liveUrl": "https://mertacar-git.github.io/wing-design-lab/",
    "githubUrl": "https://github.com/mertacar-git/wing-design-lab",
    "featured": true,
    "publishDate": "2026-10-14"
  }
];

export const projectCategories = ["All", ...new Set(projects.map(p => p.category))];
export const filterProjectsByCategory = category => category === "All" ? projects : projects.filter(p => p.category === category);
export const getFeaturedProjects = () => projects.filter(p => p.featured);
