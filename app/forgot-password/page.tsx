import React from "react";
import ForgotPasswordForm from "@/components/auth/ForgotPasswordForm";

export default function ForgotPasswordPage() {
  return (
    <div className="min-h-screen bg-[#f7f9f4] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
      {/* Subtle travel-themed background gradients */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-96 bg-gradient-to-b from-[#9ce062]/10 via-[#071a1c]/5 to-transparent pointer-events-none blur-3xl -z-10" />
      <div className="absolute -bottom-24 right-10 w-96 h-96 bg-[#9ce062]/10 rounded-full pointer-events-none blur-3xl -z-10" />

      <div className="w-full max-w-md mx-auto relative z-10">
        <ForgotPasswordForm />
      </div>
    </div>
  );
}
