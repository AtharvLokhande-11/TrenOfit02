import React from "react";
import { NavLink } from "react-router-dom";
import { Home, Utensils, Dumbbell, MessageCircle, User } from "lucide-react";

const items = [
  { to: "/dashboard", label: "Home", Icon: Home },
  { to: "/log/meal", label: "Meals", Icon: Utensils },
  { to: "/log/workout", label: "Train", Icon: Dumbbell },
  { to: "/coach", label: "Coach", Icon: MessageCircle },
  { to: "/profile", label: "You", Icon: User },
];

export default function BottomNav() {
  return (
    <nav className="bottom-nav" data-testid="bottom-nav">
      {items.map(({ to, label, Icon }) => (
        <NavLink key={to} to={to} data-testid={`nav-${label.toLowerCase()}`}
                 className={({ isActive }) => (isActive ? "active" : "")}>
          <Icon size={22} strokeWidth={2} />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
