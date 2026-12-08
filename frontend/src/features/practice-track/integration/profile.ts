import { supabase } from "../../../lib/supabase";
import { profileItems, type ProfileItem } from "../practice/profile";

/** 로그인한 사람의 팀 Profile에서 질문용 항목을 읽는다. 프로필이 없으면 빈 배열, 읽지 못하면 예외 */
export async function loadProfileItems(): Promise<ProfileItem[]> {
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError) throw authError;
  if (!auth.user) return [];
  const { data, error } = await supabase.from("profiles").select("archive").eq("user_id", auth.user.id).maybeSingle();
  if (error) throw error;
  return profileItems(data?.archive);
}
