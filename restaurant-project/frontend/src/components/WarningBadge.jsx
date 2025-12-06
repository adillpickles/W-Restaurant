import React from 'react';

const WarningBadge = ({ count }) => {
  if (count === 0) return (
    <span className="bg-green-100 text-green-800 px-3 py-1 rounded-full text-sm font-bold flex items-center gap-2">
      ✅ Good Standing
    </span>
  );

  return (
    <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg flex items-center gap-3 animate-pulse">
      <span className="text-2xl">⚠️</span>
      <div>
        <p className="font-bold">Account Warning Active</p>
        <p className="text-sm">
          You have {count}/3 warnings. 
          {count >= 2 && " Next violation will result in Deregistration."}
        </p>
      </div>
    </div>
  );
};

export default WarningBadge;