from app.config.database import db
from app.repositories.counter_repository import CounterRepository
from app.repositories.candidate_repository import CandidateRepository
from app.repositories.request_limit_repository import RequestLimitRepository
from app.repositories.password_reset_repository import PasswordResetRepository
from app.repositories.user_repository import UserRepository
from app.services.auth_service import AuthService
from app.services.candidate_service import CandidateService
from app.services.employee_service import EmployeeService
from app.services.mail_service import MailService
from app.services.password_reset_service import PasswordResetService
from app.repositories.job_repository import JobRepository
from app.services.job_service import JobService
from app.repositories.poster_repository import PosterRepository
from app.services.image_service import ImageService
from app.services.local_storage import LocalStorage
from app.services.poster_service import PosterService

job_service = JobService(JobRepository(db), CounterRepository(db))
user_repository = UserRepository(db)
request_limit_repository = RequestLimitRepository(db)
auth_service = AuthService(user_repository, request_limit_repository)
employee_service = EmployeeService(user_repository, CounterRepository(db))
password_reset_service = PasswordResetService(
    user_repository, PasswordResetRepository(db), request_limit_repository,
    MailService())
candidate_service = CandidateService(
    CandidateRepository(db), user_repository, JobRepository(db),
    CounterRepository(db))
poster_service = PosterService(
    PosterRepository(db), ImageService(), LocalStorage())
