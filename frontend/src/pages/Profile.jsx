import { useState, useEffect } from 'react';
import { getProfile, updateProfile } from '../services/profile';
import Navbar from '../components/Navbar';

export default function Profile() {
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    bio: '',
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const data = await getProfile();
        if (data) {
          setFormData({
            firstName: data.firstName || '',
            lastName: data.lastName || '',
            bio: data.bio || '',
          });
        }
      } catch (err) {
        setError(err.message || 'Failed to load profile');
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);
    try {
      const data = await updateProfile(formData);
      setFormData({
        firstName: data.firstName || '',
        lastName: data.lastName || '',
        bio: data.bio || '',
      });
      setSuccess('Profile updated successfully!');
    } catch (err) {
      setError(err.message || 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-vh-100 d-flex flex-column">
        <Navbar />
        <div className="flex-grow-1 d-flex flex-column align-items-center justify-content-center">
          <div className="spinner-border text-primary mb-3" role="status"></div>
          <p className="text-muted">Loading profile...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-vh-100 pb-5">
      <Navbar />

      <div className="container py-4">
        <div className="row justify-content-center">
          <div className="col-lg-8">
            <div className="fg-card p-4">
              <div className="d-flex align-items-center gap-2 pb-3 mb-4 border-bottom">
                <i className="fa-regular fa-user fs-5 text-primary-brand"></i>
                <h4 className="fw-bold mb-0">User Profile</h4>
              </div>

              <form onSubmit={handleSubmit}>
                {error && (
                  <div className="alert alert-danger py-2 small" role="alert">
                    {error}
                  </div>
                )}

                {success && (
                  <div className="alert alert-success py-2 small" role="alert">
                    {success}
                  </div>
                )}

                <div className="row g-3 mb-3">
                  <div className="col-sm-6">
                    <label htmlFor="firstName" className="form-label small fw-medium text-muted">
                      First Name
                    </label>
                    <input
                      id="firstName"
                      name="firstName"
                      type="text"
                      value={formData.firstName}
                      onChange={handleChange}
                      className="form-control"
                    />
                  </div>

                  <div className="col-sm-6">
                    <label htmlFor="lastName" className="form-label small fw-medium text-muted">
                      Last Name
                    </label>
                    <input
                      id="lastName"
                      name="lastName"
                      type="text"
                      value={formData.lastName}
                      onChange={handleChange}
                      className="form-control"
                    />
                  </div>
                </div>

                <div className="mb-4">
                  <label htmlFor="bio" className="form-label small fw-medium text-muted">
                    Bio
                  </label>
                  <textarea
                    id="bio"
                    name="bio"
                    rows={4}
                    value={formData.bio}
                    onChange={handleChange}
                    className="form-control"
                  />
                </div>

                <div className="d-flex justify-content-end pt-3 border-top">
                  <button
                    type="submit"
                    disabled={saving}
                    className="btn btn-primary d-flex align-items-center gap-2 px-4"
                  >
                    <i className="fa-regular fa-floppy-disk"></i>
                    <span>{saving ? 'Saving...' : 'Save Profile'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
