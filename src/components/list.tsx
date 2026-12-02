import { PostCard } from "@/components/article";
import type { PostCollectionResponse } from "@/types/api";

interface PostListProps {
  collection: PostCollectionResponse;
}

export const PostList = ({ collection }: PostListProps) => {
  if (collection.post.length === 0) {
    return (
      <p className="text-center text-[25px] text-primary">
        등록된 게시물이 없습니다.
      </p>
    );
  }

  return (
    <div className="list">
      {collection.post.map((post) => (
        <PostCard key={post._id} post={post} />
      ))}
    </div>
  );
};
