import "./action-buttons.css";
import type { ButtonHTMLAttributes } from "react";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "default" | "outline" | "ghost" | "danger";
  size?: "default" | "sm" | "icon";
};

export const Button = ({ className = "", variant = "default", size = "default", ...props }: ButtonProps) => (
  <button className={`button button-${variant} button-${size} ${className}`} {...props} />
);
