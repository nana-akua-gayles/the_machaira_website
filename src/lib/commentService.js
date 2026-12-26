
import { supabase } from "./supabaseClient";
import { getAnalyticsVisitorId } from "./analytics";

async function recordActivity({
  eventKey,
  eventType,
  userId = null,
  episodeNumber,
  entityId,
  guestName = null,
}) {
  try {
    const visitorId = getAnalyticsVisitorId();

    const { error } = await supabase
      .from("website_activity_events")
      .insert({
        event_key: eventKey,
        event_type: eventType,
        user_id: userId,
        visitor_id: visitorId,
        episode_number: episodeNumber,
        entity_id: String(entityId),
        guest_name: guestName,
        page_path: "/devotional",
      });

    if (error) {
      console.error("[analytics] Activity recording failed:", error.message);
    }
  } catch (error) {
    console.error("[analytics] Activity recording failed:", error);
  }
}

export async function getCommentsForEpisode(episodeNumber) {
  try {
    const { data: comments, error } = await supabase
      .from("devotional_comments")
      .select(
        "id, user_id, guest_name, episode_number, content, created_at, likes_count, parent_id"
      )
      .eq("episode_number", episodeNumber)
      .order("created_at", { ascending: false });

    if (error) throw error;
    if (!comments?.length) return [];

    const userIds = [
      ...new Set(comments.map((comment) => comment.user_id).filter(Boolean)),
    ];

    let profileById = new Map();

    if (userIds.length) {
      const { data: profiles, error: profilesError } = await supabase
        .from("profiles")
        .select("id, name, avatar_url")
        .in("id", userIds);

      if (profilesError) throw profilesError;

      profileById = new Map(
        profiles.map((profile) => [profile.id, profile])
      );
    }

    return comments.map((comment) => ({
      ...comment,
      author: comment.user_id
        ? profileById.get(comment.user_id) || null
        : {
            id: null,
            name: comment.guest_name,
            avatar_url: null,
          },
    }));
  } catch (error) {
    console.error("getCommentsForEpisode failed:", error);
    throw error;
  }
}

export async function addComment(
  episodeNumber,
  userId,
  content,
  parentId = null
) {
  try {
    const row = {
      episode_number: episodeNumber,
      user_id: userId,
      content,
    };

    if (parentId) row.parent_id = parentId;

    const { data, error } = await supabase
      .from("devotional_comments")
      .insert(row)
      .select()
      .single();

    if (error) throw error;

    await recordActivity({
      eventKey: `comment:${data.id}`,
      eventType: parentId ? "devotional_reply" : "devotional_comment",
      userId,
      episodeNumber,
      entityId: data.id,
    });

    return data;
  } catch (error) {
    console.error("addComment failed:", error);
    throw error;
  }
}

export async function addGuestComment(
  episodeNumber,
  guestName,
  content,
  parentId = null
) {
  try {
    const row = {
      episode_number: episodeNumber,
      guest_name: guestName,
      content,
    };

    if (parentId) row.parent_id = parentId;

    const { data, error } = await supabase
      .from("devotional_comments")
      .insert(row)
      .select()
      .single();

    if (error) throw error;

    await recordActivity({
      eventKey: `comment:${data.id}`,
      eventType: parentId ? "devotional_reply" : "devotional_comment",
      episodeNumber,
      entityId: data.id,
      guestName,
    });

    return data;
  } catch (error) {
    console.error("addGuestComment failed:", error);
    throw error;
  }
}

export async function getLikedCommentIds(userId, episodeNumber) {
  try {
    const { data, error } = await supabase
      .from("devotional_comment_likes")
      .select("comment_id, devotional_comments!inner(episode_number)")
      .eq("user_id", userId)
      .eq("devotional_comments.episode_number", episodeNumber);

    if (error) throw error;

    return (data || []).map((row) => row.comment_id);
  } catch (error) {
    console.error("getLikedCommentIds failed:", error);
    throw error;
  }
}

export async function likeComment(commentId, userId) {
  try {
    const { data, error } = await supabase
      .from("devotional_comment_likes")
      .insert({
        comment_id: commentId,
        user_id: userId,
      })
      .select("created_at")
      .single();

    if (error) {
      if (error.code === "23505") return false;
      throw error;
    }

    const { data: comment } = await supabase
      .from("devotional_comments")
      .select("episode_number")
      .eq("id", commentId)
      .maybeSingle();

    if (comment) {
      await recordActivity({
        eventKey: `like:${commentId}:${userId}:${data.created_at}`,
        eventType: "devotional_like",
        userId,
        episodeNumber: comment.episode_number,
        entityId: commentId,
      });
    }

    return true;
  } catch (error) {
    console.error("likeComment failed:", error);
    throw error;
  }
}

export async function unlikeComment(commentId, userId) {
  try {
    const { data, error } = await supabase
      .from("devotional_comment_likes")
      .delete()
      .eq("comment_id", commentId)
      .eq("user_id", userId)
      .select("comment_id");

    if (error) throw error;

    return Boolean(data?.length);
  } catch (error) {
    console.error("unlikeComment failed:", error);
    throw error;
  }
}

export async function editComment(commentId, userId, content) {
  try {
    const { data, error } = await supabase
      .from("devotional_comments")
      .update({ content })
      .eq("id", commentId)
      .eq("user_id", userId)
      .select("id, content")
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new Error("We couldn't edit this comment.");

    return data;
  } catch (error) {
    console.error("editComment failed:", error);
    throw error;
  }
}

export async function deleteComment(commentId, userId) {
  try {
    const { data, error } = await supabase
      .from("devotional_comments")
      .delete()
      .eq("id", commentId)
      .eq("user_id", userId)
      .select("id");

    if (error) throw error;
    if (!data?.length) {
      throw new Error("We couldn't delete this comment.");
    }
  } catch (error) {
    console.error("deleteComment failed:", error);
    throw error;
  }
}
