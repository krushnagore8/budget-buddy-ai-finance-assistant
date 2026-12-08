"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { 
  TrendingUp, 
  Target,
  ArrowUpRight,
  Wallet,
  PiggyBank,
  LayoutDashboard
} from "lucide-react";
import { SignedIn, SignedOut } from "@clerk/nextjs";

const HeroSection = () => {

  return (
    <section className="relative min-h-screen flex items-center overflow-hidden bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100">
      {/* Background Elements */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-blue-200 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob"></div>
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-purple-200 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob animation-delay-2000"></div>
        <div className="absolute top-40 left-40 w-80 h-80 bg-pink-200 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob animation-delay-4000"></div>
      </div>

      <div className="container mx-auto px-4 relative z-10">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          {/* Left Side - Content */}
          <div className="space-y-8">
            <div className="space-y-6">
              <div className="inline-flex items-center px-4 py-2 bg-blue-100 text-blue-800 rounded-full text-sm font-medium">
                <Wallet className="w-4 h-4 mr-2" />
                AI-Powered Finance Management
              </div>
              
              <h1 className="text-5xl md:text-7xl font-bold leading-tight">
                <span className="bg-gradient-to-r from-blue-600 via-purple-600 to-blue-800 bg-clip-text text-transparent">
                  Smart Money
                </span>
                <br />
                <span className="text-gray-800">Management</span>
              </h1>
              
              <p className="text-xl text-gray-600 leading-relaxed max-w-lg">
                Transform your financial habits with AI insights, automated budgeting, 
                and real-time spending analysis. Take control of your money like never before.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-4">
              <SignedOut>
                <Link href="/dashboard">
                  <Button size="lg" className="px-8 py-4 text-lg bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 shadow-lg hover:shadow-xl transition-all duration-300">
                    Start Free Trial
                    <ArrowUpRight className="w-5 h-5 ml-2" />
                  </Button>
                </Link>
              </SignedOut>
              <SignedIn>
                <Link href="/dashboard">
                  <Button size="lg" className="px-8 py-4 text-lg bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 shadow-lg hover:shadow-xl transition-all duration-300">
                    <LayoutDashboard className="w-5 h-5 mr-2" />
                    Go to Dashboard
                  </Button>
                </Link>
              </SignedIn>
              <Button size="lg" variant="outline" className="px-8 py-4 text-lg border-2 hover:bg-blue-50">
                Watch Demo
              </Button>
            </div>

            {/* Project Information */}
            <div className="flex items-center space-x-6 pt-4">
              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                  <span className="text-blue-600 text-sm font-bold">CS</span>
                </div>
                <span className="text-sm text-gray-600">Computer Science Project</span>
              </div>
              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                  <span className="text-green-600 text-sm font-bold">AI</span>
                </div>
                <span className="text-sm text-gray-600">AI-Powered Features</span>
              </div>
            </div>
          </div>

          {/* Right Side - Interactive Feature Showcase */}
          <div className="relative">
            {/* Main Dashboard Mockup */}
            <div className="relative bg-white rounded-3xl shadow-2xl p-8 border border-gray-100">
              {/* Header */}
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center space-x-3">
                  <div className="w-3 h-3 bg-red-400 rounded-full"></div>
                  <div className="w-3 h-3 bg-yellow-400 rounded-full"></div>
                  <div className="w-3 h-3 bg-green-400 rounded-full"></div>
                </div>
                <div className="text-sm text-gray-500 font-medium">Budget Buddy Dashboard</div>
              </div>

              {/* Chart Area */}
              <div className="mb-6">
                <div className="h-32 bg-gradient-to-r from-blue-50 to-purple-50 rounded-2xl p-4 relative overflow-hidden">
                  {/* Animated Chart Lines */}
                  <div className="absolute inset-4">
                    <svg className="w-full h-full" viewBox="0 0 200 100">
                      <path
                        d="M10,80 Q50,20 100,40 T190,30"
                        stroke="url(#gradient)"
                        strokeWidth="3"
                        fill="none"
                        className="animate-pulse"
                      />
                      <defs>
                        <linearGradient id="gradient" x1="0%" y1="0%" x2="100%" y2="0%">
                          <stop offset="0%" stopColor="#3b82f6" />
                          <stop offset="100%" stopColor="#8b5cf6" />
                        </linearGradient>
                      </defs>
                    </svg>
                  </div>
                  <div className="relative z-10">
                    <h3 className="text-lg font-semibold text-gray-800 mb-1">Spending Trends</h3>
                    <p className="text-sm text-gray-600">Last 30 days</p>
                  </div>
                </div>
              </div>

              {/* Quick Stats */}
              <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="bg-green-50 rounded-xl p-4 border border-green-100">
                  <div className="flex items-center justify-between mb-2">
                    <div className="p-2 bg-green-500 rounded-lg">
                      <TrendingUp className="w-4 h-4 text-white" />
                    </div>
                    <span className="text-xs text-green-600 font-medium">+12%</span>
                  </div>
                  <p className="text-xs text-gray-600">Savings</p>
                  <p className="text-lg font-bold text-gray-800">₹2,847</p>
                </div>
                <div className="bg-blue-50 rounded-xl p-4 border border-blue-100">
                  <div className="flex items-center justify-between mb-2">
                    <div className="p-2 bg-blue-500 rounded-lg">
                      <Target className="w-4 h-4 text-white" />
                    </div>
                    <span className="text-xs text-blue-600 font-medium">65%</span>
                  </div>
                  <p className="text-xs text-gray-600">Budget Used</p>
                  <p className="text-lg font-bold text-gray-800">₹2,925</p>
                </div>
              </div>

              {/* Recent Transactions */}
              <div>
                <h4 className="text-sm font-semibold text-gray-800 mb-3">Recent Activity</h4>
                <div className="space-y-2">
                  {[
                    { name: "Coffee Shop", amount: "₹45", type: "expense", icon: "☕" },
                    { name: "Salary", amount: "₹32,000", type: "income", icon: "💰" },
                    { name: "Grocery Store", amount: "₹892", type: "expense", icon: "🛒" }
                  ].map((transaction, index) => (
                    <div key={index} className="flex items-center justify-between p-2 hover:bg-gray-50 rounded-lg transition-colors">
                      <div className="flex items-center space-x-3">
                        <span className="text-lg">{transaction.icon}</span>
                        <span className="text-sm text-gray-700">{transaction.name}</span>
                      </div>
                      <span className={`text-sm font-medium ${
                        transaction.type === 'income' ? 'text-green-600' : 'text-red-600'
                      }`}>
                        {transaction.type === 'income' ? '+' : '-'}{transaction.amount}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Floating Elements */}
            <div className="absolute -top-6 -right-6 w-16 h-16 bg-gradient-to-br from-blue-500 to-purple-600 rounded-2xl shadow-lg flex items-center justify-center animate-bounce">
              <Wallet className="w-8 h-8 text-white" />
            </div>
            
            <div className="absolute -bottom-6 -left-6 w-14 h-14 bg-gradient-to-br from-green-500 to-emerald-600 rounded-2xl shadow-lg flex items-center justify-center animate-bounce" style={{animationDelay: '0.5s'}}>
              <PiggyBank className="w-6 h-6 text-white" />
            </div>

            {/* AI Insight Bubble */}
            <div className="absolute top-1/2 -left-8 bg-white rounded-2xl shadow-lg p-4 border border-gray-100 max-w-xs">
              <div className="flex items-start space-x-3">
                <div className="w-8 h-8 bg-gradient-to-br from-purple-500 to-pink-500 rounded-full flex items-center justify-center flex-shrink-0">
                  <span className="text-white text-sm">🤖</span>
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-800 mb-1">AI Insight</p>
                  <p className="text-xs text-gray-600">You're spending 15% less on dining this month. Great job!</p>
                </div>
              </div>
              <div className="absolute -left-2 top-4 w-4 h-4 bg-white border-l border-b border-gray-100 transform rotate-45"></div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;