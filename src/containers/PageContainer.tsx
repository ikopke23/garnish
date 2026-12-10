import { useLocation } from "react-router-dom";
import NavBar from "../components/NavBar";
import ErrorBoundary from "../components/ErrorBoundary";

type Props = {
  children: React.ReactNode;
};

export default function PageContainer({ children }: Props) {
  const { pathname } = useLocation();
  return (
    <div className="page-and-navbar">
      <NavBar />
      <div className="main">
        <ErrorBoundary key={pathname}>{children}</ErrorBoundary>
      </div>
    </div>
  );
}
