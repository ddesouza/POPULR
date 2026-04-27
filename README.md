Heatmap Platform

A real-time venue intelligence platform that ranks nearby hotspots using live location signals, AWS serverless infrastructure, and a mobile-first React Native experience.

Overview

Heatmap is a location-aware application designed to help users discover which venues are actively trending in real time.

By combining live user presence, venue entry/exit tracking, and dynamic scoring algorithms, the platform surfaces the most active nearby locations—creating a smarter alternative to static review apps or outdated popularity lists.

This project demonstrates full-stack product development across cloud infrastructure, real-time analytics, and cross-platform mobile delivery.

Features
Real-time venue rankings
Displays nearby hotspots based on live activity signals
Live user presence tracking
Continuously ingests user location pings
Dynamic popularity scoring
Calculates venue momentum using entries, exits, and occupancy
Authentication
Secure user sign-in with Supabase Auth
Venue detail pages
Live-updating metrics and trend explanations
Cross-platform support
Built with React Native + Expo for iOS, Android, and Web
Tech Stack
Frontend
React Native
Expo
TypeScript
Expo Router
Backend
AWS Lambda
Amazon API Gateway
Amazon DynamoDB
Amazon EventBridge
AWS CDK

Architecture
Mobile Client
   ↓
API Gateway
   ↓
Lambda Functions
   ↓
DynamoDB Tables
   ↓
Scheduled Aggregation via EventBridge

Core Data Flow
User logs in
App requests location permissions
Client sends periodic location pings
Backend assigns user to nearby venue
Aggregation job updates venue metrics
Frontend polls rankings and updates UI in real time
Authentication & Data
Supabase Auth
Real-time session handling

Project Goals
Build an MVP for real-time social discovery
Demonstrate scalable serverless architecture
Create a production-ready mobile experience
Validate live venue ranking as a consumer product

Current Status
Authentication complete
Real-time ranking system operational
Venue detail views implemented
End-to-end infrastructure deployed
MVP functional for live testing
Future Enhancements
WebSocket-based live updates
Personalized recommendations
Push notifications for venue surges
Category filters (clubs, lounges, bars)
Map-based visualization
Admin analytics dashboard
