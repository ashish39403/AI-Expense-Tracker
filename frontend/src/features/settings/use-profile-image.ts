import { useEffect, useState } from "react";

import { apiUrl } from "@/lib/api-client";

export function useProfileImage(token: string, avatarPath: string | null) {
  const [imageUrl, setImageUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!avatarPath) {
      setImageUrl(null);
      return;
    }

    let isCurrent = true;
    let objectUrl: string | null = null;
    fetch(apiUrl("/auth/me/avatar"), { headers: { Authorization: `Bearer ${token}` } })
      .then((response) => {
        if (!response.ok) throw new Error("Profile photo is unavailable.");
        return response.blob();
      })
      .then((blob) => {
        objectUrl = URL.createObjectURL(blob);
        if (isCurrent) setImageUrl(objectUrl);
        else URL.revokeObjectURL(objectUrl);
      })
      .catch(() => {
        if (isCurrent) setImageUrl(null);
      });

    return () => {
      isCurrent = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [token, avatarPath]);

  return imageUrl;
}
