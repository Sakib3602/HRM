import React, { useState, useContext } from 'react';
import { useForm } from 'react-hook-form';
import { FiEye, FiEyeOff } from 'react-icons/fi';
import Navbar from '../Navbar';
import Footer from '../Footer';
import heroPhoto from '../../assets/hero-site.webp';
import { useNavigate } from 'react-router';
import { useMutation } from '@tanstack/react-query';
import { AuthContext } from './AuthProvider';
import { useAlert } from '../Alert/useAlert';
import Alert from '../Alert/Alert';


interface LoginFormValues {
  email: string;
  password: string;
}

const AuthPage: React.FC = () => {
  const [showPassword, setShowPassword] = useState(false);
  const { login } = useContext(AuthContext)!;
  const navigate = useNavigate();
  const { alert, showAlert, hideAlert } = useAlert();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>();

  const mutationLogin = useMutation({
    mutationFn: async ({ email, password }: LoginFormValues) => {
      await login(email, password);
    },
    onSuccess: () => {
      showAlert({
        type: 'success',
        title: 'Logged in',
        message: 'Taking you to the home page',
        duration: 2,
      });
      setTimeout(() => navigate('/'), 1200);
    },
    onError: () => {
      showAlert({
        type: 'error',
        title: 'Login failed',
        message: 'Invalid email or password. Please try again.',
        duration: 4,
      });
    },
  });

  const onSubmit = (data: LoginFormValues) => {
    mutationLogin.mutate(data);
  };

  return (
    <>
      {alert && (
        <Alert
          type={alert.type}
          title={alert.title}
          message={alert.message}
          duration={alert.duration}
          onClose={hideAlert}
        />
      )}

      <div className="flex min-h-dvh flex-col">
        <Navbar />
        <main className="grid flex-1 lg:grid-cols-2">
          <div className="flex items-center px-4 py-12 sm:px-6 lg:px-8">
            <div className="mx-auto w-full max-w-sm">
              <h1 className="text-3xl font-medium text-ink">Log in</h1>
              <p className="mt-2 text-ink-2">Use the email and password HR gave you</p>

              <form className="mt-8 space-y-5" onSubmit={handleSubmit(onSubmit)} noValidate>
                <div>
                  <label htmlFor="email" className="label">
                    Email
                  </label>
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    className="field h-11"
                    {...register('email', {
                      required: 'Email is required',
                      pattern: {
                        value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                        message: 'Enter a valid email',
                      },
                    })}
                  />
                  {errors.email && <p className="field-error">{errors.email.message}</p>}
                </div>

                <div>
                  <label htmlFor="password" className="label">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      className="field h-11 pr-12"
                      {...register('password', { required: 'Password is required', minLength: { value: 6, message: 'Password must be at least 6 characters', }, })}
                    />
                    <button
                      type="button"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      onClick={() => setShowPassword(!showPassword)}
                      className="icon-btn absolute top-1 right-1"
                    >
                      {showPassword ? <FiEyeOff size={18} /> : <FiEye size={18} />}
                    </button>
                  </div>
                  {errors.password && <p className="field-error">{errors.password.message}</p>}
                </div>

                <button type="submit" disabled={mutationLogin.isPending} className="btn btn-primary h-11 w-full">
                  {mutationLogin.isPending ? 'Logging in' : 'Log in'}
                </button>
                <p className="text-[13px] text-ink-2">Forgot your password? Ask HR for help</p>
              </form>
            </div>
          </div>
          <div className="relative hidden lg:block">
            <img src={heroPhoto} alt="" className="absolute inset-0 size-full object-cover object-[60%_50%]" />
            <div className="absolute inset-0 bg-[#141b0c]/35" />
          </div>
        </main>
        <Footer />
      </div>
    </>
  );
};

export default AuthPage;
